// Fake sample emails for the "Try a sample" button and for unit tests.
// They are made up for demonstration. Links are never opened by the app.

export interface SampleEmail {
  id: string;
  label: string;
  raw: string;
}

export const SAMPLES: SampleEmail[] = [
  {
    id: "microsoft",
    label: "Fake Microsoft password alert",
    raw: `Delivered-To: sam.taylor@example.com
Return-Path: <bounce@mailer-blast.ru>
Authentication-Results: mx.example.com;
       spf=fail (domain of bounce@mailer-blast.ru does not designate 203.0.113.45 as permitted sender) smtp.mailfrom=bounce@mailer-blast.ru;
       dkim=none;
       dmarc=fail (p=REJECT sp=REJECT dis=NONE) header.from=micros0ft-security.com
From: "Microsoft Account Team" <no-reply@micros0ft-security.com>
Reply-To: helpdesk.ms365@gmail.com
To: sam.taylor@example.com
Subject: Action required: Your password expires in 24 hours
Date: Mon, 30 Nov 2026 08:14:22 +0000
MIME-Version: 1.0
Content-Type: text/html; charset="UTF-8"

<html><body>
<p>Dear user,</p>
<p>Our records show your Microsoft 365 password will expire within 24 hours. To avoid losing access to your mailbox, you must verify your account immediately.</p>
<p><a href="http://micros0ft-security.com/owa/login.php?id=8812">https://account.microsoft.com/security</a></p>
<p>If you do not confirm your password today, your account will be suspended.</p>
<p>Microsoft Account Team</p>
</body></html>
`,
  },
  {
    id: "paypal",
    label: "Fake PayPal account limited",
    raw: `Return-Path: <service@paypal.com.account-verify.top>
Authentication-Results: mx.example.com;
       spf=softfail smtp.mailfrom=paypal.com.account-verify.top;
       dkim=fail header.d=account-verify.top;
       dmarc=none
From: "PayPal Service" <service@paypal.com.account-verify.top>
To: customer@example.com
Subject: Your account has been limited
Date: Sun, 29 Nov 2026 19:02:11 +0000
MIME-Version: 1.0
Content-Type: text/html; charset="UTF-8"

<html><body>
<p>Dear Customer,</p>
<p>We noticed unusual sign-in activity on your PayPal account. As a precaution your account access has been restricted.</p>
<p>Please confirm your identity and update your billing information to restore full access:</p>
<p><a href="http://paypal.com.account-verify.top/signin/restore">Restore my account</a></p>
<p>Failure to verify within 48 hours will result in permanent account closure.</p>
<p>Thanks,<br>PayPal</p>
</body></html>
`,
  },
  {
    id: "dhl",
    label: "Fake parcel delivery with attachment",
    raw: `Return-Path: <notice@dhl-parcel-track.click>
Authentication-Results: mx.example.com;
       spf=pass smtp.mailfrom=dhl-parcel-track.click;
       dkim=pass header.d=dhl-parcel-track.click;
       dmarc=pass header.from=dhl-parcel-track.click
From: "DHL Express" <notice@dhl-parcel-track.click>
To: you@example.com
Subject: Delivery failed - action needed
Date: Sat, 28 Nov 2026 10:45:00 +0000
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="BOUNDARY"

--BOUNDARY
Content-Type: text/plain; charset="UTF-8"

Hello Customer,

We were unable to deliver your parcel because of an unpaid customs fee of $1.99.
Pay the fee now to reschedule delivery: https://bit.ly/3dhl-fee

Your shipping invoice is attached. The parcel will be returned to sender if payment is not received today.

DHL Express
--BOUNDARY
Content-Type: text/html; name="DHL_Invoice.pdf.html"
Content-Disposition: attachment; filename="DHL_Invoice.pdf.html"

<html><body>Invoice</body></html>
--BOUNDARY--
`,
  },
];
