import { describe, it, expect, beforeEach } from 'vitest';
import {
    extractCode, getCachedCode, clearCodeCache, htmlToText, MIN_SCORE, MARGIN,
} from '../extract-code';

const code = (mail) => {
    const r = extractCode(mail);
    return r && r.type === 'code' ? r.value : null;
};

// ---------------------------------------------------------------- fixtures

const MICROSOFT = {
    subject: 'Microsoft account security code',
    text: `Microsoft account

Security code

Please use the following security code for the Microsoft account ab***@example.com.

Security code: 365805

If you don't recognize the Microsoft account ab***@example.com, you can click
https://account.live.com/dp?ft=-DdQ1wM3Pn5tXzk7 to remove your email address from that account.

Thanks,
The Microsoft account team

Privacy Statement: https://go.microsoft.com/fwlink/?LinkId=521839
Microsoft Corporation, One Microsoft Way, Redmond, WA 98052
©2024 Microsoft`,
};

const GOOGLE = {
    // Google prefixes the subject code with "G-"; we return the bare digits.
    subject: 'G-847291 is your Google verification code',
    text: `Google

Verify your email address

To finish setting up your Google Account, enter this verification code:

847291

This code will expire in 10 minutes. If you didn't request this code, you can
safely ignore this email. Someone else might have typed your email address by mistake.

You received this email to let you know about important changes to your Google
Account and services.
© 2024 Google LLC, 1600 Amphitheatre Parkway, Mountain View, CA 94043, USA`,
};

const APPLE = {
    subject: 'Your Apple ID Code',
    text: `Dear Jane Appleseed,

Your Apple ID Code is: 482913. Don't share it with anyone.

The code is valid for 10 minutes. If you did not request this code, someone may
be trying to access your account. Do not share this code with anyone.

Apple ID | Support | Privacy Policy
Copyright © 2024 Apple Inc. One Apple Park Way, Cupertino, CA 95014, United States
All Rights Reserved.`,
};

const DISCORD_HTML = `<!DOCTYPE html>
<html><head><title>Verify Email Address for Discord</title>
<style type="text/css">a { color:#5865f2 } .btn { background:#5865f2; }</style></head>
<body style="background:#f9f9f9">
<div style="display:none;max-height:0;overflow:hidden">Thanks for registering for an account on Discord!</div>
<table width="640" cellpadding="0" cellspacing="0"><tr><td style="padding:40px 50px">
  <h2 style="font-size:20px;color:#4f545c">Hey testuser,</h2>
  <p>Thanks for registering for an account on Discord! Before we get started, we just need to
  confirm that this is you. Click below to verify your email address:</p>
  <p style="text-align:center">
    <a href="https://click.discord.com/ls/click?upn=u001.Ak3Xb9QhZq-2BV7&amp;source=email" style="background:#5865f2;color:white;padding:15px 19px;border-radius:3px" target="_blank">Verify Email</a>
  </p>
  <p>Or copy this link:<br>
  <a href="https://click.discord.com/ls/click?upn=u001.Ak3Xb9QhZq-2BV7&amp;source=email">https://click.discord.com/ls/click?upn=u001.Ak3Xb9QhZq-2BV7</a></p>
</td></tr>
<tr><td style="font-size:12px;color:#99aab5;text-align:center">
  Sent by Discord &bull; <a href="https://discord.com/blog">check our blog</a> &bull; <a href="https://twitter.com/discord">@discord</a><br>
  444 De Haro Street, Suite 200, San Francisco, CA 94107<br>
  <a href="https://discord.com/email/unsubscribe?id=99182">Unsubscribe</a> &middot; <a href="https://support.discord.com/hc">Help Center</a>
</td></tr></table>
</body></html>`;

const DISCORD_LOGIN = {
    subject: 'Your Discord login code',
    text: `Hey testuser,

Somebody (hopefully you) is trying to log in to your Discord account from a new location.

Your Discord login code is 913377

If this wasn't you, please change your password immediately.

Sent by Discord • 444 De Haro Street, Suite 200, San Francisco, CA 94107`,
};

const STEAM = {
    subject: 'Your Steam account: Access from new web or mobile device',
    text: `Dear testuser,

Here is the Steam Guard code you need to login to account testuser:

F7G2K

This email was generated because of a login attempt from a web or mobile device
located at 203.0.113.42 (US). The login attempt included your correct account name and password.

The Steam Guard code is required to complete the login. No one can access your
account without also accessing this email.

If you are not attempting to login then please change your Steam password,
and consider changing your email password as well to ensure your account security.

If you are having trouble accessing your account, please visit
https://help.steampowered.com for assistance.

The Steam Team
https://store.steampowered.com

Valve Corporation, PO Box 1688 Bellevue, WA 98009
© Valve Corporation. All rights reserved. All trademarks are property of their respective owners in the US and other countries.`,
};

const TIKTOK = {
    subject: '123456 is your verification code',
    text: `TikTok

Verification Code

123456

Verification codes expire after 5 minutes. If you didn't request this code,
you can ignore this message.

This is an automatically generated email. Replies to this email address aren't monitored.
TikTok Pte. Ltd., 1 Raffles Quay, #26-10, South Tower, Singapore 048583
Privacy Policy | Terms of Service`,
};

const GITHUB = {
    subject: 'Your GitHub launch code',
    text: `Here is your GitHub launch code: 31415926

Continue signing up for GitHub by entering the code above.
This code will expire in 15 minutes. If you did not request this code, you can safely
ignore this email.

Thanks,
The GitHub Team

You're receiving this email because a sign-up was started with this address.
GitHub, Inc. ・88 Colin P Kelly Jr Street ・San Francisco, CA 94107`,
};

const GITHUB_DEVICE = {
    subject: '[GitHub] Please verify your device',
    text: `Hey octocat!

A sign in attempt requires further verification because we did not recognize your device.
To complete the sign in, enter the verification code on the unrecognized device.

Device: Chrome on Windows
Verification code: 724016

If you did not attempt to sign in to your account, your password may be compromised.
Visit https://github.com/settings/security to create a new, strong password for your GitHub account.

Thanks,
The GitHub Team
GitHub, Inc. ・88 Colin P Kelly Jr Street ・San Francisco, CA 94107`,
};

const AMAZON = {
    subject: 'amazon.com: Sign-in attempt',
    text: `Amazon

Someone who knows your password is attempting to sign-in to your account.

Your one-time password (OTP) is 734190

Don't share this OTP with anyone. Amazon will never ask you for it.
If you placed an order recently, you can view it in Your Orders.

We hope to see you again soon.
Amazon.com
© 1996-2024, Amazon.com, Inc. or its affiliates`,
};

const BANK = {
    subject: 'Confirm your purchase',
    text: `First Example Bank

Order #4829173 placed on 03/14/2024
Total: $129.99 (USD)

Your verification code is 552014. It expires in 10 minutes.

Never share this code. If you did not make this purchase, call 1-800-555-0199
or (415) 555-0123 immediately.

Account ending 4821
First Example Bank, 1200 Main Street, Suite 300, Columbus, OH 43215`,
};

const NEWSLETTER = {
    subject: 'Your weekly deals from ShopMart – Week of May 6, 2024',
    text: `Hi there,

This week's top picks are here! Prices valid May 6 – May 12, 2024.

• Wireless Earbuds Pro — now $49.99 (was $79.99), save 37%
• 4K Smart TV 55" — $1399.00, model QN55Q60
• Coffee Maker 1200W — €89,95
Use promo code SAVE20 at checkout for an extra 20% off orders over $100.

Your order #4829173 has shipped! Tracking number: 1Z999AA10123456784
Order 55120398 — delivered on 05/01/2024 at 10:45am.

Store hours: Mon–Fri 9:00–21:00
Visit us: 1234 Market Street, Suite 500, San Francisco, CA 94103
Call 1-800-555-0199 or (415) 555-0123
Banner size 1200 x 400 · Rewards member since 2019 · You have 2,450 points (12.5% more)

© 2024 ShopMart Inc. All rights reserved.
Unsubscribe | Privacy Policy | View in browser`,
};

const HTML_ONLY = `<!DOCTYPE html>
<html><head>
<meta charset="utf-8"><title>Your sign-in code</title>
<style>.code { color:#123456; } td { border-color:#654321 }</style>
</head>
<body style="margin:0;background-color:#eeeeee">
<!-- preheader: 112233 should never be picked -->
<div style="display:none;font-size:1px;color:#ffffff;line-height:1px;max-height:0px;opacity:0;overflow:hidden">
  Use 998877 to sign in &zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;
</div>
<span aria-hidden="true">Your code 445500</span>
<style>.x { background:#123456 }</style>
<table role="presentation" width="100%" style="max-width:600px">
  <tr><td><h1 style="font-size:24px">Confirm it&#39;s you</h1></td></tr>
  <tr><td style="font-size:16px">Enter the following code to finish signing in to Acme&nbsp;Cloud:</td></tr>
  <tr><td align="center" style="font-size:32px;font-weight:bold;letter-spacing:6px;background:#f4f4f4;border:1px solid #dddddd;padding:16px 0">604281</td></tr>
  <tr><td style="font-size:14px;color:#666666">This code expires in 10 minutes. Ticket 4417 &amp; ref 20240501 are for support only.</td></tr>
  <tr><td style="font-size:12px;color:#999999">Acme Inc., 500 Howard St, San Francisco, CA 94105 &copy; 2024</td></tr>
</table>
</body></html>`;

// ---------------------------------------------------------------- tests

describe('constants', () => {
    it('exports sane thresholds', () => {
        expect(MIN_SCORE).toBeGreaterThan(0);
        expect(MARGIN).toBeGreaterThan(0);
    });
});

describe('htmlToText', () => {
    it('drops style/script/head/comments and hidden elements', () => {
        const t = htmlToText(HTML_ONLY);
        expect(t).toContain('604281');
        expect(t).not.toMatch(/998877|445500|112233|#123456|#654321/);
        expect(t).not.toContain('Your sign-in code'); // <title> in <head>
    });

    it('puts block elements on their own lines and decodes entities', () => {
        const t = htmlToText('<p>Hello&nbsp;&amp; welcome</p><div>It&#39;s <b>here</b>:</div><table><tr><td>123456</td></tr></table>x<br>y &#x41;');
        expect(t.split('\n').filter(Boolean)).toEqual(["Hello & welcome", "It's here:", '123456', 'x', 'y A']);
    });

    it('handles hidden attribute, font-size:0 and nested hidden elements', () => {
        const t = htmlToText('<div hidden><div>a</div>secret</div><p style="overflow:hidden">shown</p><span style="font-size:0">zero</span><span style="font-size:0.9em">small</span>');
        expect(t).toBe('shown\nsmall');
    });

    it('returns empty string for empty input', () => {
        expect(htmlToText('')).toBe('');
        expect(htmlToText(null)).toBe('');
    });
});

describe('extractCode – real-world style emails', () => {
    it('Microsoft security code', () => {
        const r = extractCode(MICROSOFT);
        expect(r).toMatchObject({ type: 'code', value: '365805', source: 'body' });
        expect(r.score).toBeGreaterThanOrEqual(MIN_SCORE);
    });

    it('Google: subject "G-xxxxxx" and body agree', () => {
        const r = extractCode(GOOGLE);
        expect(r).toMatchObject({ type: 'code', value: '847291' });
    });

    it('Apple: does not pick the Cupertino zip code', () => {
        expect(code(APPLE)).toBe('482913');
    });

    it('Discord verify email → magic link (no code)', () => {
        const r = extractCode({ subject: 'Verify Email Address for Discord', html: DISCORD_HTML });
        expect(r).toEqual({
            type: 'link',
            value: 'https://click.discord.com/ls/click?upn=u001.Ak3Xb9QhZq-2BV7&source=email',
            label: 'Verify Email',
        });
    });

    it('Discord login code', () => {
        expect(code(DISCORD_LOGIN)).toBe('913377');
    });

    it('Steam Guard 5-char code', () => {
        expect(code(STEAM)).toBe('F7G2K');
    });

    it('Steam Guard all-letter code on its own line', () => {
        expect(code({ ...STEAM, text: STEAM.text.replace('F7G2K', 'MDXVK') })).toBe('MDXVK');
    });

    it('TikTok: subject + body', () => {
        const r = extractCode(TIKTOK);
        expect(r).toMatchObject({ type: 'code', value: '123456' });
    });

    it('GitHub launch code (8 digits)', () => {
        expect(code(GITHUB)).toBe('31415926');
    });

    it('GitHub device verification', () => {
        expect(code(GITHUB_DEVICE)).toBe('724016');
    });

    it('Amazon OTP', () => {
        expect(code(AMAZON)).toBe('734190');
    });

    it('bank-style email full of order/price/phone/account numbers', () => {
        expect(code(BANK)).toBe('552014');
    });

    it('newsletter with prices, years, dates, zips, phones, promo code → null', () => {
        expect(extractCode(NEWSLETTER)).toBeNull();
    });

    it('HTML-only email: code in big styled box; preheader and hex colours ignored', () => {
        const r = extractCode({ subject: 'Your sign-in code', text: '', html: HTML_ONLY });
        expect(r).toMatchObject({ type: 'code', value: '604281', source: 'body' });
    });

    it('HTML box styling alone lifts a code with a distant keyword', () => {
        const html = `<p>Please use the following code to continue with your registration at Example Shop.</p>
            <p>We are happy to have you with us, the whole team says hello and welcome.</p>
            <div style="font-size:28px;letter-spacing:4px;border:1px dashed #ccc"><strong>730194</strong></div>`;
        expect(code({ html })).toBe('730194');
        // the same text without emphasis is not confident enough
        expect(code({ text: htmlToText(html).replace(/\n730194/, ' 730194') })).toBeNull();
    });
});

describe('extractCode – candidate shapes', () => {
    it('joins codes split by a space or a dash', () => {
        expect(code({ text: 'Your code is 123 456' })).toBe('123456');
        expect(code({ text: 'Your code is 123-456' })).toBe('123456');
        expect(code({ text: 'Your verification code: ABC-123' })).toBe('ABC123');
    });

    it('uppercase alphanumeric codes', () => {
        expect(code({ subject: 'Verify your account', text: 'Hi,\n\nYour verification code is A7K2QX\n\nThanks' })).toBe('A7K2QX');
    });

    it('does not join three groups (phone-like)', () => {
        expect(code({ text: 'Your code is 415 555 0123' })).toBeNull();
    });

    it('rejects all-letter words even on their own line without a keyword', () => {
        expect(code({ text: 'Big news!\n\nHELLO\n\nWe are launching soon.' })).toBeNull();
    });
});

describe('extractCode – ambiguity and rejections', () => {
    it('two different codes with no distinguishing keyword → null', () => {
        const text = `Here are your backup verification codes, keep them somewhere safe:
482019
739102
Each code can be used once.`;
        expect(extractCode({ text })).toBeNull();
    });

    it('same value repeated reinforces instead of competing', () => {
        const r = extractCode({ text: 'Your code is 551903.\n\nAgain, your code: 551903' });
        expect(r).toMatchObject({ value: '551903' });
        expect(r.score).toBeGreaterThan(extractCode({ text: 'Your code is 551903.' }).score);
    });

    it('rejects the email\'s own id', () => {
        expect(extractCode({ text: 'Your code is 552901', mailId: 552901 })).toBeNull();
        expect(code({ text: 'Message 10234\nYour code is 778812', mailId: 10234 })).toBe('778812');
    });

    it('times, dates and URL parameters are never codes', () => {
        const text = `Meeting at 12:34 on 2024-05-01 (05/01/2024).
Click to verify your email: https://x.com/verify?token=884422`;
        const r = extractCode({ text });
        expect(r?.type).not.toBe('code');
        expect(r).toEqual({ type: 'link', value: 'https://x.com/verify?token=884422', label: 'verify' });
        // HTML variant: anchor text says Verify
        const html = '<p>Meeting at 12:34 on 2024-05-01.</p><a href="https://x.com/verify?token=884422">Verify</a>';
        expect(extractCode({ html })).toEqual({ type: 'link', value: 'https://x.com/verify?token=884422', label: 'Verify' });
    });

    it('email addresses and paths are not codes', () => {
        expect(code({ text: 'Your code was sent to user123456@example.com' })).toBeNull();
        expect(code({ text: 'Your code: see /account/554433/settings' })).toBeNull();
    });

    it('copyright year near the word "code" is not a code', () => {
        expect(extractCode({ text: 'Thanks for reading.\n\n© 2024 Code Labs Inc. All rights reserved.' })).toBeNull();
        expect(extractCode({ text: 'Promo code below\nCopyright 2023' })).toBeNull();
    });

    it('prices, percentages, dimensions and thousands separators are rejected', () => {
        expect(code({ text: 'Your code price: $1299' })).toBeNull();
        expect(code({ text: 'Your code gives 2500% more' })).toBeNull();
        expect(code({ text: 'Code banner 1200x800' })).toBeNull();
        expect(code({ text: 'Code total 1,2345' })).toBeNull();
    });

    it('hex colours are rejected', () => {
        expect(code({ text: 'code color #123456' })).toBeNull();
    });
});

describe('extractCode – other languages', () => {
    it('Spanish', () => {
        expect(code({ subject: 'Código de verificación', text: 'Hola,\nTu código de verificación es 908172\nCaduca en 10 minutos.' })).toBe('908172');
    });

    it('Russian', () => {
        expect(code({ text: 'Здравствуйте!\nВаш код: 445566\nНикому не сообщайте его.' })).toBe('445566');
    });

    it('Chinese, with and without a space', () => {
        expect(code({ text: '您好，\n您的验证码是 778899，5分钟内有效。' })).toBe('778899');
        expect(code({ text: '您的验证码是778899，请勿泄露。' })).toBe('778899');
    });

    it('German', () => {
        expect(code({ text: 'Ihr Bestätigungscode lautet:\n\n381920\n\nViele Grüße' })).toBe('381920');
    });
});

describe('extractCode – magic links', () => {
    it('ignores when there are several distinct sign-in links', () => {
        const html = '<a href="https://a.example.com/login?t=1">Sign in</a> <a href="https://b.example.com/login?t=2">Log in</a>';
        expect(extractCode({ html })).toBeNull();
    });

    it('ignores mailto, unsubscribe and help links', () => {
        const html = `<a href="mailto:help@example.com">Confirm by email</a>
            <a href="https://example.com/unsubscribe?u=1">Confirm unsubscribe</a>
            <a href="https://example.com/magic?t=abc">Sign in to Example</a>`;
        expect(extractCode({ html })).toEqual({ type: 'link', value: 'https://example.com/magic?t=abc', label: 'Sign in to Example' });
    });

    it('uses aria-label for icon-only buttons', () => {
        const html = '<a href="https://example.com/m/xyz" aria-label="Log in"><img src="btn.png"></a>';
        expect(extractCode({ html })).toMatchObject({ type: 'link', value: 'https://example.com/m/xyz', label: 'Log in' });
    });

    it('a lone "Continue reading" link in a newsletter is not a magic link', () => {
        const html = '<p>Our spring collection is here.</p><a href="https://shop.example.com/blog/1">Continue reading</a>';
        expect(extractCode({ html })).toBeNull();
    });

    it('code wins over a link', () => {
        const html = '<p>Your login code is <b>215566</b></p><a href="https://example.com/login">Log in</a>';
        expect(code({ html })).toBe('215566');
    });
});

describe('getCachedCode', () => {
    beforeEach(() => clearCodeCache());

    it('caches by id and does not re-parse', () => {
        let reads = 0;
        const mail = {
            id: 42,
            subject: 'Your code',
            get text() { reads++; return 'Your verification code is 365805'; },
            message: '',
        };
        const first = getCachedCode(mail);
        const readsAfterFirst = reads;
        const second = getCachedCode(mail);
        expect(first).toMatchObject({ type: 'code', value: '365805' });
        expect(second).toBe(first);
        expect(reads).toBe(readsAfterFirst);
        clearCodeCache();
        getCachedCode(mail);
        expect(reads).toBeGreaterThan(readsAfterFirst);
    });

    it('does not cache mails without id', () => {
        let reads = 0;
        const mail = { subject: '', get text() { reads++; return 'Your code is 365805'; } };
        getCachedCode(mail);
        const n = reads;
        getCachedCode(mail);
        expect(reads).toBeGreaterThan(n);
    });

    it('uses message as HTML (or as text when it is not HTML)', () => {
        expect(getCachedCode({ id: 'a', subject: '', text: '', message: HTML_ONLY })).toMatchObject({ value: '604281' });
        expect(getCachedCode({ id: 'b', subject: '', text: '', message: 'Your code is 290411' })).toMatchObject({ value: '290411' });
        expect(getCachedCode(null)).toBeNull();
    });
});
