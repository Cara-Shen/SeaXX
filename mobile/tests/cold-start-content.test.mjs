import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { cityOptions } from '../src/utils/city-options.ts';
import { isCoverStyle } from '../src/utils/cover-style.ts';

const pack = JSON.parse(readFileSync(new URL('../content/cold-start-20261012.json', import.meta.url), 'utf8'));
const oldSeed = readFileSync(new URL('../supabase/demo_seed.sql', import.meta.url), 'utf8');
const taxonomySeed = readFileSync(new URL('../supabase/seed.sql', import.meta.url), 'utf8');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const codePoints = value => Array.from(value).length;

test('cold-start pack remains local review content with exact non-legacy identifiers', () => {
  assert.equal(pack.schema_version, 1);
  assert.equal(pack.status, 'local_review_only_not_imported');
  assert.equal(pack.personas.length, 8);
  assert.equal(pack.demo_posts.length, 24);
  assert.equal(pack.launch_drafts.length, 8);
  const records = [...pack.personas, ...pack.demo_posts];
  assert.equal(new Set(records.map(record => record.id)).size, 32);
  for (const record of records) {
    assert.match(record.id, uuid);
    assert.equal(record.developer_batch, pack.batch_id);
    assert.equal(oldSeed.includes(record.id), false);
  }
});

test('every fictional persona is visibly identified, non-login, and uses a selectable city', () => {
  for (const person of pack.personas) {
    assert.match(person.display_name, /·示例$/);
    assert.match(person.bio, /虚构演示人物/);
    assert.match(person.role_title, /^示例角色：/);
    assert.equal(person.login_enabled, false);
    assert.equal(person.avatar, 'default_fish');
    assert.ok(cityOptions.some(city => city.region === person.region));
    assert.equal('email' in person, false);
    assert.equal('password' in person, false);
  }
});

test('every sample post retains visible disclosure and current MVP text/cover/taxonomy bounds', () => {
  const authorIds = new Set(pack.personas.map(person => person.id));
  for (const post of pack.demo_posts) {
    assert.ok(authorIds.has(post.author_id));
    assert.ok(post.body.startsWith(`${pack.handling.visible_demo_marker}\n\n`));
    assert.ok(codePoints(post.title) >= 4 && codePoints(post.title) <= 160);
    assert.ok(codePoints(post.body) > 0 && codePoints(post.body) <= 30000);
    assert.ok(isCoverStyle(post.cover_style));
    assert.ok(taxonomySeed.includes(`('${post.primary_topic_code}',`));
    assert.ok(post.tags.length <= 5);
    assert.equal(new Set(post.tags).size, post.tags.length);
    assert.ok(post.tags.every(tag => codePoints(tag) > 0 && codePoints(tag) <= 30));
    assert.ok(['experience', 'question', 'pitfall', 'resource_recommendation'].includes(post.content_type));
    if (post.content_type === 'resource_recommendation') assert.ok(post.relationship_disclosure);
  }
  assert.equal(new Set(pack.demo_posts.map(post => post.title)).size, 24);
  assert.equal(new Set(pack.demo_posts.map(post => post.cover_style)).size, 4);
  assert.ok(new Set(pack.demo_posts.map(post => post.primary_topic_code)).size >= 8);
});

test('sample opportunities have no actionable fictional job, event, or paid service', () => {
  for (const post of pack.demo_posts.filter(post => post.tags.includes('招聘'))) {
    assert.match(post.body, /不是在招人|无实际空缺/);
    assert.match(post.body, /请不要.*简历|不接收简历/);
  }
  const eventInterest = pack.demo_posts.find(post => post.category === '活动意向样例');
  assert.equal(eventInterest.content_type, 'question');
  assert.match(eventInterest.body, /没有已安排的聚会/);
  for (const post of pack.demo_posts) {
    for (const key of ['event_id', 'starts_at', 'registration_url', 'application_url', 'contact_email', 'published_at', 'media_path']) {
      assert.equal(key in post, false);
    }
  }
});

test('real-team launch drafts are separately reviewed, not attributed to fictional people', () => {
  assert.equal(new Set(pack.launch_drafts.map(draft => draft.key)).size, 8);
  for (const draft of pack.launch_drafts) {
    assert.equal(draft.review_status, 'needs_real_team_author_review');
    assert.ok(draft.required_before_publish.length >= 2);
    assert.match(draft.required_before_publish.join(' '), /真实团队/);
    assert.equal('author_id' in draft, false);
    assert.equal('published_at' in draft, false);
    assert.ok(codePoints(draft.title) >= 4 && codePoints(draft.title) <= 160);
    assert.ok(draft.tags.length <= 5);
  }
  assert.match(pack.launch_drafts.find(draft => draft.key === 'launch-05').body, /不是一个实际岗位/);
  assert.match(pack.launch_drafts.find(draft => draft.key === 'launch-07').body, /还没有确定时间/);
});

test('batch contains no synthetic engagement and preserves cleanup and source boundaries', () => {
  for (const key of ['comments', 'likes', 'follows', 'messages', 'auth_users']) assert.equal(key in pack, false);
  assert.match(pack.handling.cleanup, /精确 ID/);
  assert.match(pack.handling.cleanup, /不得直接删除 Auth/);
  assert.match(pack.handling.developer_identification, /未写入数据库/);
  assert.equal(pack.cold_start_experiment_proposal.status, 'recommendation_not_approved_kpi_or_schedule');
  assert.equal(pack.cold_start_experiment_proposal.sources.length, 2);
  const reading = pack.demo_posts.find(post => post.source_url);
  assert.equal(new URL(reading.source_url).hostname, 'help.shopify.com');
  assert.equal(reading.content_type, 'question');
  assert.equal('source_published_on' in reading, false);
});
