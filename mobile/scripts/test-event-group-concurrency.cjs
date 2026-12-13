// Real concurrent PostgreSQL transactions; no app configuration or cloud access.
// Creates its own Unix-socket-only temporary cluster; finally stops it on completion/error.
// Scratch data/logs are retained for inspection, never recursively deleted.
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const { mkdtempSync, existsSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');

const pgBin = process.env.SEAXX_QA_PG_BIN || '/opt/homebrew/opt/postgresql@15/bin';
for (const tool of ['initdb', 'pg_ctl', 'psql']) assert.ok(existsSync(path.join(pgBin, tool)), `Missing ${tool}; no install attempted`);
const scratch = mkdtempSync(path.join(tmpdir(), 'seaxx-group-concurrency-'));
const data = path.join(scratch, 'cluster');
const user = 'seaxx_local_qa';
// Explicit connection options override PGHOST/PGDATABASE; never consume a cloud URL.
const connection = ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose', '-h', scratch, '-p', '5432', '-U', user, '-d', 'postgres'];
const sessions = new Set();
let started = false, sequence = 0, passed = 0;
const owner = 'e1000000-0000-4000-8000-000000000001';
const member = 'e1000000-0000-4000-8000-000000000002';
const uuid = n => `e2000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const literal = text => `'${text.replaceAll("'", "''")}'`;
const action = (event, kind, payload = {}) => `select public.event_group_action('${event}','${kind}',${literal(JSON.stringify(payload))}::jsonb);`;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

class Session {
  constructor() {
    this.child = spawn(path.join(pgBin, 'psql'), connection, {
      env: { ...process.env, PGAPPNAME: `seaxx_local_concurrency_${++sequence}`, PGCONNECT_TIMEOUT: '5' },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.error = ''; this.output = ''; this.pending = null; this.exited = false;
    sessions.add(this);
    this.child.stderr.on('data', chunk => { this.error += chunk; });
    this.child.stdout.on('data', chunk => {
      this.output += chunk;
      if (this.pending && this.output.includes(this.pending.marker + '\n')) {
        const pending = this.pending; this.pending = null;
        const result = this.output.slice(0, this.output.indexOf(pending.marker)).trim(); this.output = '';
        pending.resolve(result);
      }
    });
    this.closed = new Promise(resolve => this.child.once('close', () => {
      this.exited = true;
      if (this.pending) { const pending = this.pending; this.pending = null; pending.reject(Error(this.error || 'psql exited before query completion')); }
      resolve();
    }));
    const onError = error => {
      this.error += error.message;
      if (this.pending) { this.pending.reject(error); this.pending = null; }
    };
    this.child.on('error', onError);
    this.child.stdin.on('error', onError);
  }
  query(sql) {
    assert.ok(!this.pending && !this.exited, 'Session is idle and connected');
    const marker = `SEAXX_QUERY_${++sequence}`;
    return new Promise((resolve, reject) => {
      this.pending = { marker, resolve, reject };
      this.child.stdin.write(`${sql}\n\\echo ${marker}\n`);
    });
  }
  async close() {
    if (!this.exited) this.child.stdin.end('\\q\n');
    await this.closed; sessions.delete(this);
  }
}
async function connect(actor) {
  const session = new Session();
  session.pid = Number(await session.query("set statement_timeout='12s'; select pg_backend_pid();"));
  if (actor) await session.query(`set role authenticated; select set_config('request.jwt.claim.sub','${actor}',false);`);
  return session;
}
async function waitForBlock(admin, session) {
  const deadline = Date.now() + 6000;
  while (Date.now() < deadline) {
    const count = Number(await admin.query(`select cardinality(pg_blocking_pids(${session.pid}));`));
    if (count > 0) return;
    if (session.exited) throw Error('Competing transaction exited before a lock wait');
    await pause(20);
  }
  throw Error('Expected a real PostgreSQL lock wait, not merely sequential execution');
}
async function overlap(admin, firstActor, firstSql, secondActor, secondSql) {
  const first = await connect(firstActor), second = await connect(secondActor);
  try {
    const firstResult = await first.query('begin; ' + firstSql);
    const secondResult = second.query(secondSql).then(value => ({ value }), error => ({ error }));
    await waitForBlock(admin, second);
    await first.query('commit;');
    return { first: firstResult, second: await secondResult };
  } finally { await Promise.all([first.close(), second.close()]); }
}
async function runCase(label, test) { await test(); passed++; console.log(`PASS ${passed}: ${label}`); }

(async () => {
  try {
    execFileSync(path.join(pgBin, 'initdb'), ['-D', data, '-U', user, '--auth-local=trust', '--auth-host=reject', '--no-locale', '--encoding=UTF8'], { stdio: 'pipe' });
    execFileSync(path.join(pgBin, 'pg_ctl'), ['-D', data, '-l', path.join(scratch, 'postgres.log'), '-o', `-k ${scratch} -c listen_addresses='' -c unix_socket_permissions=0700 -c wal_level=logical`, '-w', 'start'], { stdio: 'pipe' });
    started = true;
    execFileSync(path.join(pgBin, 'psql'), [...connection, '-f', path.resolve(__dirname, '../tests/event-group-concurrency-setup.sql')], { stdio: 'pipe' });
    const admin = await connect();
    async function event(n, joined = true) {
      const id = uuid(n);
      await admin.query(`insert into public.events values('${id}','Local concurrency ${n}','${owner}','published');`);
      if (joined) {
        const organizer = await connect(owner), participant = await connect(member);
        try { await organizer.query(action(id, 'enable')); await participant.query(action(id, 'join')); }
        finally { await organizer.close(); await participant.close(); }
      }
      return id;
    }
    const jsonResult = result => JSON.parse(result.split('\n').at(-1));
    const denied = (result, code) => { assert.ok(result.error, 'Expected rejected competing transaction'); assert.match(result.error.message, new RegExp(code)); };
    const count = (table, id) => admin.query(`select count(*) from public.${table} where event_id='${id}';`).then(Number);

    await runCase('concurrent first enable creates one group and one organizer membership', async () => {
      const id = await event(1, false);
      const result = await overlap(admin, owner, action(id, 'enable'), owner, action(id, 'enable'));
      assert.ok(!result.second.error); assert.equal(await count('event_groups', id), 1); assert.equal(await count('event_group_members', id), 1);
    });
    await runCase('same-token concurrent send returns the same committed message, not two', async () => {
      const id = await event(2), sql = action(id, 'send', { token: uuid(102), body: 'Local exact retry' });
      const result = await overlap(admin, member, sql, member, sql);
      assert.ok(!result.second.error); assert.deepEqual(jsonResult(result.first), jsonResult(result.second.value)); assert.equal(await count('event_group_messages', id), 1);
    });
    await runCase('same token with changed text is rejected after waiting for the first send', async () => {
      const id = await event(3);
      const result = await overlap(admin, member, action(id, 'send', { token: uuid(103), body: 'Original' }), member, action(id, 'send', { token: uuid(103), body: 'Replacement' }));
      denied(result.second, '22023'); assert.equal(await count('event_group_messages', id), 1);
    });
    await runCase('concurrent same-intent reports create exactly one reporter-owned record', async () => {
      const id = await event(4), sql = action(id, 'report', { token: uuid(104), reason: 'Local report retry' });
      const result = await overlap(admin, member, sql, member, sql);
      assert.ok(!result.second.error); assert.deepEqual(jsonResult(result.first), jsonResult(result.second.value)); assert.equal(await count('event_group_reports', id), 1);
    });
    await runCase('removal commits before a waiting send: send denied and no message saved', async () => {
      const id = await event(5);
      const result = await overlap(admin, owner, action(id, 'remove', { profile_id: member }), member, action(id, 'send', { token: uuid(105), body: 'Must not save' }));
      denied(result.second, '42501'); assert.equal(await count('event_group_messages', id), 0);
    });
    await runCase('send commits before waiting removal: history retained but removed member cannot read', async () => {
      const id = await event(6);
      const result = await overlap(admin, member, action(id, 'send', { token: uuid(106), body: 'Sent before removal' }), owner, action(id, 'remove', { profile_id: member }));
      assert.ok(!result.second.error); assert.equal(await count('event_group_messages', id), 1);
      const removed = await connect(member);
      try {
        const snapshot = jsonResult(await removed.query(`select public.event_group_snapshot('${id}');`));
        assert.equal(snapshot.membership, 'removed'); assert.deepEqual(snapshot.page.messages, []);
        assert.equal(await removed.query(`select count(*) from public.event_group_messages where event_id='${id}';`), '0');
      } finally { await removed.close(); }
    });
    await runCase('removal commits before waiting rejoin: tombstone prevents self-rejoin', async () => {
      const id = await event(7);
      const result = await overlap(admin, owner, action(id, 'remove', { profile_id: member }), member, action(id, 'join'));
      denied(result.second, '42501');
      assert.equal(await admin.query(`select status from public.event_group_members where event_id='${id}' and profile_id='${member}';`), 'removed');
    });
    await runCase('rejoin commits before waiting removal: removal still wins, no restored access', async () => {
      const id = await event(8), participant = await connect(member);
      try { await participant.query(action(id, 'leave')); } finally { await participant.close(); }
      const result = await overlap(admin, member, action(id, 'join'), owner, action(id, 'remove', { profile_id: member }));
      assert.ok(!result.second.error);
      assert.equal(await admin.query(`select status from public.event_group_members where event_id='${id}' and profile_id='${member}';`), 'removed');
    });
    console.log(`All ${passed} local concurrent-transaction cases passed. Not hosted Realtime/native/weak-network acceptance.`);
  } finally {
    await Promise.all([...sessions].map(session => session.close()));
    if (started) execFileSync(path.join(pgBin, 'pg_ctl'), ['-D', data, '-m', 'fast', '-w', 'stop'], { stdio: 'pipe' });
    console.log(`${started ? 'Stopped local cluster' : 'Cluster was not started'}; scratch evidence retained at ${scratch}`);
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
