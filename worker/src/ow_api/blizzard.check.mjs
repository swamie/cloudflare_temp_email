// Self-check for blizzard.ts:  node worker/src/ow_api/blizzard.check.mjs   (Node 22.6+ loads the .ts module itself)
import assert from 'node:assert/strict';
import { codeFromBody, isBlizzardSender, kindOf, subjectOf } from './blizzard.ts';

// Wording copied from a real "Account Verification" email (code replaced).
const realHtml = `<td style="font-size: 24px">Here’s your security code:</td></tr></table>
<p><em style="color: #3ed500;">QX7K2M</em></p><p> Hello Andrew!</p>
<p> We’ve received a security request from your Battle.net Account. Please use the code above to verify your access to your account.</p>
<p> <i><b>Note:</b> The code will expire in 10 minutes, so please verify soon!</i></p>`;

assert.equal(codeFromBody('', realHtml), 'QX7K2M');
assert.equal(codeFromBody('Here’s your security code: 482913 ... to verify your access to your account.', ''), '482913');
assert.equal(codeFromBody('', realHtml.replace('verify your access to your account', 'confirm your new email')), null,
    'a code with other wording is refused');
assert.equal(codeFromBody('', '<p>Click this button to verify your Battle.net Account email address</p>'), null);
assert.equal(codeFromBody('', '<p>Here’s your security code:</p><em>Hello</em> verify your access to your account'), null,
    'words are not codes');

assert.equal(kindOf('Battle.net Account Verification'), 'code');
assert.equal(kindOf('  battle.net account verification '), 'code');
assert.equal(kindOf('Battle.net Account - Account Change Notice'), 'change');
assert.equal(kindOf('Battle.net Account - Password Change Notice'), 'change');
assert.equal(kindOf('Battle.net Account Email Verification - Action Required'), 'change');
assert.equal(kindOf('Battle.net Account Verification: confirm your email change'), 'change', 'not the exact code subject');
assert.equal(kindOf('Help us keep your Battle.net Account safe with a security check'), 'other');

assert.equal(isBlizzardSender('noreply@battle.net'), true);
assert.equal(isBlizzardSender('NoReply@Mail.Blizzard.com'), true);
assert.equal(isBlizzardSender('noreply@battle.net.evil.com'), false);
assert.equal(isBlizzardSender('battle.net@evil.com'), false);

const raw = 'Received: x\r\nSubject: Battle.net Account\r\n Verification\r\nFrom: a\r\n\r\nSubject: not this one';
assert.equal(subjectOf(raw), 'Battle.net Account Verification');
assert.equal(subjectOf('From: a\r\n\r\nSubject: body only'), '');

console.log('blizzard.ts: all checks passed');
