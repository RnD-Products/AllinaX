"""Build the AllinaX account pages: signin, signup, demo, customer, verify-code, forgot-password, reset-password, 404.

Run from the project folder:  python3 tools/auth.py
All share one layout (form left, lighthouse panel right). Head and icon sprite are copied from site/about.html.
Behaviour lives in site/main.js ("account pages").
"""
import html, os, re

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site')
src = open(os.path.join(SITE, 'about.html'), encoding='utf-8').read()
TOP = src[:src.index('</svg>', src.index('Icon sprite')) + 6]
if TOP.count('<symbol') != src.count('<symbol'):
    raise SystemExit('icon sprite was cut short: check about.html')

ICON = {
    'arrow': '<svg class="ico"><use href="#i-arrow"/></svg>',
    'check': '<svg class="ico"><use href="#i-check"/></svg>',
    'mail': '<svg class="ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="1.5" y="2.5" width="13" height="11" rx="2.6"/><path d="m1.7 4.8 4.6 2.6c1.3.75 2.1.75 3.4 0l4.6-2.6"/></svg>',
    'back': '<svg class="ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.8 3.5 5.5 8l4.3 4.5"/></svg>',
    'home': '<svg class="ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="M2 7.2 8 2l6 5.2v4.3A2.5 2.5 0 0 1 11.500 14h-7A2.5 2.5 0 0 1 2 11.500Z"/><path d="M6.200 14v-3.200a1.800 1.800 0 0 1 3.600 0V14"/></svg>',
    'help': '<svg class="ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="8" cy="8" r="6.300"/><path d="M8 7.400v3.300M8 5.200v.05"/></svg>',
    'owner': '<svg class="ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="M2.500 6.500V12A1.800 1.800 0 0 0 4.300 13.800h7.400A1.800 1.800 0 0 0 13.500 12V6.500"/><path d="M1.600 5.400 2.900 2.200h10.200l1.300 3.200a2.100 2.100 0 0 1-4.250.3 2.150 2.150 0 0 1-4.300 0A2.100 2.100 0 0 1 1.600 5.400Z"/></svg>',
    'customer': '<svg class="ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><circle cx="8" cy="5" r="2.800"/><path d="M2.600 13.800c.5-2.700 2.700-4.100 5.400-4.100s4.900 1.400 5.400 4.100"/></svg>',
    'admin': '<svg class="ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="M8 1.600 13.200 3.500v4c0 3.300-2.100 5.700-5.200 6.900-3.100-1.200-5.200-3.600-5.200-6.900v-4Z"/><path d="m5.800 7.800 1.600 1.600 2.900-3.100"/></svg>',
    'google': '<svg class="ico" viewBox="0 0 18 18"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"/><path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"/></svg>',
    'apple': '<svg class="ico" viewBox="0 0 10.667 13" fill="currentColor"><path d="M5.333 2.667C5.333 1.333 6.333 0 7.667 0c0 1.333-1 2.667-2.334 2.667Z"/><path d="M5.667 3.56c-.344 0-.61-.109-.906-.231C4.385 3.175 3.959 3 3.262 3 2.015 3 0 4 0 6.666 0 9.768 2.07 13 3.403 13c.447 0 .849-.175 1.233-.343.352-.153.689-.3 1.031-.3.342 0 .679.147 1.03.3.385.168.787.343 1.233.343.929 0 2.042-1.567 2.737-3.566-1.08-.454-1.775-1.522-1.775-2.767 0-1.086.577-1.807 1.441-2.334C9.667 3.333 8.676 3 7.963 3c-.697 0-1.123.175-1.499.329-.296.122-.454.231-.797.231Z"/></svg>',
}

PANEL = '''  <aside class="ac-art photo" data-pix="0.5,1,0.5,0.32" data-cell="10" aria-label="Customer ratings">
    <img src="assets/img/scene-lighthouse.jpg" alt="">
    <div class="ac-trust">
      <p>Trusted by 3,000+ businesses around the world</p>
      <div class="ac-ratings">
        <div><b>4.9</b><span><i role="img" aria-label="5 out of 5 stars">★★★★★</i>Ease of use</span></div>
        <div><b>4.8</b><span><i role="img" aria-label="5 out of 5 stars">★★★★★</i>Customer support</span></div>
        <div><b>4.7</b><span><i role="img" aria-label="4 out of 5 stars">★★★★<s>★</s></i>Value for money</span></div>
      </div>
    </div>
  </aside>'''


def field(label, name, type_, ph, auto, extra='', hint=''):
    return (f'<div class="ac-field"><label for="{name}">{label}</label>'
            f'<input id="{name}" name="{name}" type="{type_}" placeholder="{ph}" autocomplete="{auto}" required {extra}aria-describedby="{name}-e{" " + name + "-h" if hint else ""}">'
            f'<p class="ac-err" id="{name}-e" hidden></p>' + (f'<p class="ac-hint" id="{name}-h">{hint}</p>' if hint else '') + '</div>')


def btn(icon, text, kind='sun', attrs='type="submit"', href=None):
    t = f'a href="{href}"' if href else f'button {attrs}'
    return f'<{t} class="ac-btn {kind}">{ICON[icon]}{text}</{t.split()[0]}>'


def social(flow, text):
    go = f'verify-code.html?flow={flow}'
    return (f'<div class="ac-or">{text}</div><div class="ac-social">'
            f'{btn("google", "Continue with Google", "white", href=go)}{btn("apple", "Continue with Apple", "white", href=go)}</div>')


ROLES = (('owner', 'Business owner'), ('customer', 'Customer'), ('admin', 'Super admin'))


def roles(legend):
    return (f'<fieldset class="ac-roles"><legend>{legend}</legend><div>' + ''.join(
        f'<label><input type="radio" name="role" value="{v}"{" checked" if v == "owner" else ""}><span>{ICON[v]}{t}</span></label>' for v, t in ROLES) + '</div></fieldset>')


# The demo login is public on purpose: site/main.js opens the sample data in this tab, no account is involved.
DEMO = ('<section class="ac-demo" aria-label="Demo login"><div class="ac-demo-top"><div><h2>Just looking? Try the demo</h2>'
        '<p>The full product with sample data. No account needed.</p></div><button type="button" class="ac-btn white" data-demo>Open demo</button></div>'
        '<dl><div><dt>Email</dt><dd id="demoEmail">owner@allinax.demo</dd></div><div><dt>Password</dt><dd>Demo-2026</dd></div></dl></section>')


def page(file, title, desc, h1, sub, body, gap=32, before='', form='', extra=''):
    top = TOP
    esc = lambda s: html.escape(s, quote=True)
    for pat, val in ((r'(<title>)[^<]*', title), (r'(<meta name="description" content=")[^"]*', desc),
                     (r'(<meta property="og:title" content=")[^"]*', title), (r'(<meta property="og:description" content=")[^"]*', desc)):
        top, n = re.subn(pat, lambda m: m.group(1) + esc(val), top, count=1)
        assert n, (file, pat)
    top = re.sub(r'\n\s*<meta name="robots"[^>]*>', '', top)
    top = top.replace('<meta name="theme-color"', '<meta name="robots" content="noindex" />\n  <meta name="theme-color"', 1)
    top = re.sub(r'<body class="[^"]*"', '<body class="page-ac"', top, count=1)
    tag = 'form' if form else 'div'
    out = f'''{top}

<main class="ac" id="top">
  <div class="ac-main">
    <a class="ac-logo" href="index.html" aria-label="AllinaX home"><svg viewBox="-1 1 41 41" aria-hidden="true"><use href="#logo"/></svg></a>
    <{tag} class="ac-card" style="--gap:{gap}px{extra}"{" " + form.replace("@@", file) if form else ""}>
      {before}<div class="ac-head"><h1>{h1}</h1><p id="acSub">{sub}</p></div>
      {body}
    </{tag}>
  </div>
{PANEL}
</main>
<script src="main.js"></script>
</body>
</html>
'''
    open(os.path.join(SITE, file), 'w', encoding='utf-8').write(out)


page('signin.html', 'Sign in — AllinaX', 'Sign in to your AllinaX business profile.',
     'Welcome back', 'Sign in to manage your bookings, store and money in one place.',
     '<p class="ac-note" id="acNote" role="status" hidden>Password updated. Sign in with your new password.</p>'
     + roles('Sign in as') + '<div class="ac-fields">' + field('Email', 'email', 'email', 'you@business.com', 'email')
     + field('Password', 'password', 'password', 'Enter your password', 'current-password') +
     '<div class="ac-opts"><span>Keep me signed in on this device</span><a href="forgot-password.html">Forgot password?</a></div></div>'
     + btn('arrow', 'Sign in') + DEMO + social('signin', 'or') +
     '<p class="ac-foot">New to AllinaX? <a href="signup.html">Create an account</a></p>',
     24, extra=';--b:4px', form='data-account data-step=\"@@\" data-next=\"verify-code.html?flow=signin\" novalidate')

page('signup.html', 'Create your account — AllinaX', 'Start free. Set up your business in a few minutes, no card needed.',
     'Create your account', 'Start free. You can set up your business in a few minutes.',
     roles('I am a') + '<p class="ac-note plain" id="acAdmin" hidden>Super admin access is given by the AllinaX team, so you can’t sign up for it. You can look around in the demo.</p><div class="ac-fields" id="acFields">' + field('Full name', 'name', 'text', 'Maya Chen', 'name')
     + field('Email', 'email', 'email', 'you@business.com', 'email')
     + field('Password', 'password', 'password', 'At least 8 characters', 'new-password', 'minlength="8" data-strong ',
             'Use 8 or more characters with a number and a symbol.') + '</div>'
     + btn('arrow', 'Create account') + DEMO + social('signup', 'or sign up with') +
     '<p class="ac-foot">By creating an account you agree to the <a href="terms.html">Terms</a> and the <a href="privacy.html">Privacy policy</a>.</p>'
     '<p class="ac-foot">Already have an account? <a href="signin.html">Sign in</a></p>',
     20, form='data-account data-step=\"@@\" data-next=\"verify-code.html?flow=signup\" novalidate')

page('verify-code.html', 'Verify your code — AllinaX', 'Enter the 6-digit code to continue to AllinaX.',
     'Check your messages', 'Enter the 6-digit code we sent to +1 512 555 0184.',
     '<div class="ac-codewrap"><div class="ac-code" id="acCode" role="group" aria-label="6-digit code">'
     + ''.join(f'<input type="text" inputmode="numeric" maxlength="1" aria-label="Digit {i}"{" autocomplete=" + chr(34) + "one-time-code" + chr(34) if i == 1 else ""}>' for i in range(1, 7))
     + '</div><p class="ac-err" id="codeErr" role="alert" hidden>Enter all 6 digits of the code.</p></div>'
     + btn('check', 'Verify and continue') +
     '<p class="ac-foot"><span id="acWait">Didn’t get a code? Resend in <span id="acLeft">0:42</span></span>'
     '<span id="acAgain" hidden>Didn’t get a code? <button type="button" id="acResend">Resend code</button></span> · '
     '<button type="button" id="acMethod">Use another method</button></p>',
     32, form='data-verify novalidate')

page('forgot-password.html', 'Forgot your password? — AllinaX', 'Reset your AllinaX password.',
     'Forgot your password?', 'Enter your email and we will send you a code to reset it.',
     '<div class="ac-fields">' + field('Email', 'email', 'email', 'you@business.com', 'email') + '</div>'
     + btn('mail', 'Send reset code') + btn('back', 'Back to sign in', 'white', href='signin.html'),
     24, extra=';--b:4px;--o:-4px', form='data-account data-step=\"@@\" data-next=\"verify-code.html?flow=reset\" novalidate')

page('reset-password.html', 'Set a new password — AllinaX', 'Choose a new password for your AllinaX account.',
     'Set a new password', 'Choose a strong password you have not used before.',
     '<div class="ac-fields">' + field('New password', 'password', 'password', 'At least 8 characters', 'new-password', 'minlength="8" data-strong ')
     + field('Confirm password', 'confirm', 'password', 'Repeat your password', 'new-password', 'data-match="password" ') +
     '<div class="ac-strength" id="acStrength" data-score="0"><div aria-hidden="true"><i></i><i></i><i></i><i></i></div>'
     '<p><span>Password strength</span><b aria-live="polite">Not set</b></p></div></div>'
     + btn('check', 'Reset password'),
     32, extra=';--b:4px', form='data-account data-step=\"@@\" data-next=\"signin.html?reset=1\" novalidate')

page('404.html', 'Page not found — AllinaX', 'That page could not be found.',
     'We can’t find that page', 'The link may be broken or the page may have moved. Try going back to your dashboard or search for what you need.',
     '<div class="ac-pair">' + btn('home', 'Back to dashboard', href='app/') .replace('<a ', '<a data-app ')
     + btn('help', 'Contact support', 'white', href='contact.html') + '</div>',
     24, before='<p class="ac-404" aria-hidden="true">404</p>')
page('demo.html', 'Try the demo — AllinaX', 'Look around AllinaX with sample data. No account needed.',
     'Try the demo', 'Pick a side to look around. Everything is sample data, and nothing you change is kept.',
     '<div class="ac-picks">' + ''.join(
         f'<button type="button" class="ac-pick" data-demo="{v}">{ICON[v]}<span><b>{t}</b>{d}</span>{ICON["arrow"]}</button>' for (v, t), d in zip(ROLES, (
             'Bookings, store, money and growth for Bloom Studio', 'A client’s bookings, orders, invoices and messages', 'Every business on AllinaX, their plans and requests'))) + '</div>'
     '<p class="ac-foot">Ready for your own? <a href="signup.html">Create an account</a></p>', 24)

page('customer.html', 'Your customer account — AllinaX', 'Your AllinaX customer account.',
     'Hi there', 'Your customer account is ready.',
     '<div class="ac-note plain" id="acCustomer"><b>Nothing here yet</b>Businesses can’t link their bookings, orders and invoices to customer accounts yet. When they can, yours will show here.</div>'
     + btn('arrow', 'See how it will look', attrs='type="button" data-demo="customer"') + btn('back', 'Sign out', 'white', attrs='type="button" id="acSignOut"')
     + '<p class="ac-foot">Run a business too? <a href="signup.html?as=owner">Create a business account</a> with another email.</p>', 24)
print('built 8 account pages')
