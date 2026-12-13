import assert from 'node:assert/strict';
import test from 'node:test';
import { confirmProfileUpdate, hasUnsavedProfileEdit, normalizeProfileDraft, prepareProfileEdit, requireSignOutSuccess } from '../src/utils/profile-edit.ts';

const original = { displayName: 'momo', roleTitle: '', region: '洛杉矶', industry: '', bio: '喜欢交流\n认识同行', expertiseSummary: '经验\n第二行', avatarPath: '' };

test('profile draft detects every public field without changing the committed profile', () => {
  for (const field of Object.keys(original)) {
    const draft = { ...original, [field]: '新的输入' };
    assert.equal(hasUnsavedProfileEdit(original, draft), true);
  }
  assert.equal(original.displayName, 'momo');
  assert.equal(hasUnsavedProfileEdit(original, { ...original }), false);
});

test('profile whitespace and reverting to original values do not prompt unnecessarily', () => {
  assert.equal(hasUnsavedProfileEdit(original, { ...original, displayName: ' momo ', roleTitle: ' ', expertiseSummary: '经验\n第二行\n' }), false);
  assert.equal(hasUnsavedProfileEdit(original, normalizeProfileDraft(original)), false);
});

test('profile save trims optional fields while preserving internal lines and the input object', () => {
  const draft = { ...original, roleTitle: ' 运营 ', industry: ' ' };
  assert.deepEqual(prepareProfileEdit(draft), { ...original, roleTitle: '运营' });
  assert.equal(draft.roleTitle, ' 运营 ');
});

test('invalid profile names and overlong biographies fail before persistence', () => {
  assert.throws(() => prepareProfileEdit({ ...original, displayName: '  ' }), /显示名称/);
  assert.throws(() => prepareProfileEdit({ ...original, displayName: '名'.repeat(81) }), /80/);
  assert.equal(prepareProfileEdit({ ...original, displayName: '😀'.repeat(80) }).displayName, '😀'.repeat(80));
  assert.throws(() => prepareProfileEdit({ ...original, expertiseSummary: '经'.repeat(1201) }), /1200/);
});

test('profile confirmation uses returned canonical fields, not the submitted draft', () => {
  const row = { id: 'qa-account', display_name: '服务器称呼', role_title: null, region: 'Los Angeles, CA', industry: null, bio: '服务器简介', expertise_summary: '已保存\n第二行', avatar_path: 'qa-account/canonical.jpg' };
  assert.deepEqual(confirmProfileUpdate('qa-account', row), {
    displayName: '服务器称呼', roleTitle: '', region: 'Los Angeles, CA', industry: '', bio: '服务器简介', expertiseSummary: '已保存\n第二行', avatarPath: 'qa-account/canonical.jpg',
  });
  assert.equal(row.role_title, null);
});

test('optional bio trims edges, preserves lines and stays separate from expertise', () => {
  const input = { ...original, bio: '  简介\n第二行  ' };
  const prepared = prepareProfileEdit(input);
  assert.equal(prepared.bio, '简介\n第二行');
  assert.equal(prepared.expertiseSummary, original.expertiseSummary);
  assert.equal(input.bio, '  简介\n第二行  ');
  assert.equal(prepareProfileEdit({ ...original, bio: '  ' }).bio, '');
  assert.equal(hasUnsavedProfileEdit(original, { ...original, bio: '' }), true);
  assert.equal(hasUnsavedProfileEdit(original, { ...original, bio: ` ${original.bio}\n` }), false);
});

test('bio follows existing database character limit, including emoji', () => {
  assert.equal(prepareProfileEdit({ ...original, bio: '😀'.repeat(1200) }).bio, '😀'.repeat(1200));
  assert.throws(() => prepareProfileEdit({ ...original, bio: '简'.repeat(1201) }), /个人简介.*1200/);
  assert.throws(() => prepareProfileEdit({ ...original, bio: '😀'.repeat(1201) }), /个人简介.*1200/);
});

test('empty returned bio stays empty rather than copying expertise or local draft', () => {
  const confirmed = confirmProfileUpdate('qa-account', {
    id: 'qa-account', display_name: 'momo', role_title: null, region: null,
    industry: null, bio: null, expertise_summary: '保留的经验', avatar_path: null,
  });
  assert.equal(confirmed.bio, '');
  assert.equal(confirmed.avatarPath, '');
  assert.equal(confirmed.expertiseSummary, '保留的经验');
});

test('missing or wrong-account profile confirmations cannot commit local success', () => {
  assert.throws(() => confirmProfileUpdate('qa-account', null), /未保存/);
  assert.throws(() => confirmProfileUpdate('qa-account', { id: 'other-account', display_name: '错误账户' }), /未保存/);
});

test('returned Auth sign-out errors are failures rather than permission to clear a draft', async () => {
  const draft = { ...original, displayName: '尚未保存' };
  let cleared = false;
  const finish = async (result) => { requireSignOutSuccess(await Promise.resolve(result)); cleared = true; };
  await assert.rejects(finish({ error: 'Auth failed' }), /退出失败/);
  assert.equal(cleared, false);
  assert.equal(draft.displayName, '尚未保存');
  await finish({ error: null });
  assert.equal(cleared, true);
});
