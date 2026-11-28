// Self-check for blizzard.ts:  node worker/src/ow_api/blizzard.check.mjs   (Node 22.6+ loads the .ts module itself)
import assert from 'node:assert/strict';
import { codeOf, decide, isBlizzardSender, subjectOf } from './blizzard.ts';

// --- codeOf: the green <em> in quoted-printable source, as Blizzard sends it (soft line break inside the style)
const qpCode = 'Subject: x\r\n\r\n<td>Here=E2=80=99s your security code:</td></tr></table>\r\n'
    + '<p style=3D" "><em style=3D"font-family: \'Noto Sans\'; font-size: 28px; col=\r\nor: #3ed500; font-style: normal;">QX7K2M</em></p>';
assert.equal(codeOf(qpCode), 'QX7K2M');
assert.equal(codeOf(qpCode.replace('QX7K2M', '482913')), '482913');
assert.equal(codeOf(qpCode.replace('#3ed500', '#ffffff')), null, 'only the green code box counts');
assert.equal(codeOf(qpCode.replace('QX7K2M', 'Hola')), null, 'words are not codes');
assert.equal(codeOf('Subject: x\r\n\r\n<a href=3D"https://account.battle.net/overview?ticket=3DABC">Verificar</a>'), null);

// --- subjectOf: plain and RFC 2047 encoded (real Spanish subjects from the inbox)
assert.equal(subjectOf('Received: x\r\nSubject: Battle.net Account\r\n Verification\r\n\r\nSubject: body'), 'Battle.net Account Verification');
assert.equal(subjectOf('Subject: =?UTF-8?Q?Mi_cuenta_de_Battle.net_-_Aviso_de_cambio_de_contrase=C3=B1a?=\r\n\r\n'),
    'Mi cuenta de Battle.net - Aviso de cambio de contraseña');
assert.equal(subjectOf('Subject: =?UTF-8?Q?Verificaci=C3=B3n_por_email_de_cuenta?=\r\n =?UTF-8?Q?_de_Battle.net:_Acci=C3=B3n_requerida?=\r\n\r\n'),
    'Verificación por email de cuenta de Battle.net: Acción requerida');
assert.equal(subjectOf('Subject: =?UTF-8?B?SG9sYQ==?=\r\n\r\n'), 'Hola');
assert.equal(subjectOf('From: a\r\n\r\nSubject: body only'), '');

// --- sender: only Blizzard's account mailer
assert.equal(isBlizzardSender('noreply@battle.net'), true);
assert.equal(isBlizzardSender(' NoReply@Battle.net '), true);
assert.equal(isBlizzardSender('news@email.blizzard.com'), false, 'newsletters never pause codes');
assert.equal(isBlizzardSender('noreply@battle.net.evil.com'), false);

// --- decide: real sequences from the inbox (times in seconds, now = seconds after the first mail)
const m = (s, subject, code = null) => ({ at: s * 1000, subject, code });
const at = (s) => s * 1000;

// Nov 13, mstato (English): new-device login alert, three codes, then "e-mail address has been updated"
const nov13 = [
    m(0, 'Help us keep your Battle.net Account safe with a security check'),
    m(52, 'Battle.net Account Verification', 'AAA111'),
    m(80, 'Battle.net Account Verification', 'BBB222'),
    m(136, 'Battle.net Account Verification', 'CCC333'),
];
assert.deepEqual(decide(nov13, at(140)), { status: 'ok', code: 'CCC333', received_at: at(136) }, 'login: newest code');
const nov13Changed = [...nov13, m(260, 'Battle.net Account - Account Change Notice')];
assert.equal(decide(nov13Changed, at(270)).status, 'paused', 'after the change notice codes stop');
assert.equal(decide(nov13Changed, at(270)).subject, 'Battle.net Account - Account Change Notice');
assert.equal(decide(nov13Changed, at(260 + 3601)).status, 'none', 'pause ends after an hour');

// Spanish login: an alert we cannot read, then the code 40 s later -> the alert is treated as the login alert
const esLogin = [m(0, 'Ayúdanos a mantener segura tu cuenta de Battle.net'), m(40, 'Verificación de cuenta de Battle.net', 'ES4X2K')];
assert.deepEqual(decide(esLogin, at(60)), { status: 'ok', code: 'ES4X2K', received_at: at(40) });

// Nov 28, idk (Spanish, real): code first, login alert 2 s after it -> the code is shown
const esReal = [m(0, 'Verificación de cuenta de Battle.net', 'C96L89'),
    m(2, 'Ayúdanos a mantener tu cuenta de Battle.net segura con una verificación de seguridad.')];
assert.deepEqual(decide(esReal, at(30)), { status: 'ok', code: 'C96L89', received_at: at(0) });
// the same with an alert subject we do not know: still a login alert by timing
assert.equal(decide([esReal[0], m(2, 'Unknown wording')], at(30)).status, 'ok');
// a change notice a minute after a code is not mistaken for the alert
assert.equal(decide([esReal[0], m(60, 'Mi cuenta de Battle.net - Aviso de cambio de contraseña')], at(70)).status, 'paused');

// Nov 28, idk (Spanish): email verification then password change notice -> paused, no code
const idk = [m(0, 'Correo de verificación de tu cuenta de Battle.net - Acción requerida'),
    m(60, 'Mi cuenta de Battle.net - Aviso de cambio de contraseña')];
assert.equal(decide(idk, at(90)).status, 'paused');
assert.equal(decide(idk, at(90)).subject, 'Mi cuenta de Battle.net - Aviso de cambio de contraseña');

// a code after a change in the same hour is still held back
assert.equal(decide([...idk, m(300, 'Verificación de cuenta', 'NEW123')], at(310)).status, 'paused');

// an English alert with no code after it is not a change
assert.equal(decide([m(0, 'Help us keep your Battle.net Account safe with a security check')], at(10)).status, 'none');

// old code: none
assert.equal(decide([m(0, 'Battle.net Account Verification', 'OLD999')], at(601)).status, 'none', 'codes last 10 minutes');
assert.equal(decide([], at(0)).status, 'none');

console.log('blizzard.ts: all checks passed');
