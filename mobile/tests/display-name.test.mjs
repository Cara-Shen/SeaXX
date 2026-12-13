import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_DISPLAY_NAME, displayNameOrDefault } from '../src/utils/display-name.ts';
import { prepareCredentials } from '../src/auth/credentials.ts';

test('missing nickname consistently uses lowercase xx without email/number generation', () => {
  assert.equal(DEFAULT_DISPLAY_NAME, 'xx');
  for (const value of [undefined, null, '', ' \n ', 12, {}]) assert.equal(displayNameOrDefault(value), 'xx');
  assert.equal(displayNameOrDefault('', undefined, '  Cara '), 'Cara');
});

test('custom names including legacy default words remain unchanged', () => {
  for (const name of ['Cara', 'momo', '新用户', 'xx·示例01', '阿沐·示例']) {
    assert.equal(displayNameOrDefault(name), name);
  }
});

test('signup leaves an omitted name for server numbering but keeps custom input and exact password', () => {
  for (const name of ['', '  ']) assert.equal(prepareCredentials('signUp', 'qa@example.com', ' password ', name).displayName, '');
  assert.equal(prepareCredentials('signUp', 'qa@example.com', ' password ', ' 自选昵称 ').displayName, '自选昵称');
  assert.equal(prepareCredentials('signUp', 'qa@example.com', ' password ', '').password, ' password ');
  assert.equal(prepareCredentials('signIn', 'qa@example.com', 'password', '').displayName, '');
});
