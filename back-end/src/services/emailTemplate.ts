export function getVerificationEmailHtml(code:string, username:string) :string {
  return `
  <!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>Verify Your Email</title>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          background: #f5f5f5;
          margin: 0;
          padding: 40px 20px;
        }
        .container {
          max-width: 600px;
          margin: 0 auto;
          background: #ffffff;
          border-radius: 12px;
          overflow: hidden;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }
        .header {
          background: #3d5a80;
          padding: 40px 40px 36px;
          text-align: center;
        }
        .logo {
          font-size: 28px;
          font-weight: 700;
          color: #ffffff;
          margin: 0;
          letter-spacing: -0.5px;
        }
        .content {
          padding: 40px;
        }
        h1 {
          font-size: 22px;
          font-weight: 600;
          color: #1a1a1a;
          margin: 0 0 16px 0;
        }
        p {
          font-size: 16px;
          color: #4a4a4a;
          line-height: 1.6;
          margin: 0 0 24px 0;
        }
        .code-wrapper {
          background: #f8f9fa;
          border: 2px solid #e1e4e8;
          border-radius: 8px;
          padding: 24px;
          text-align: center;
          margin: 32px 0;
        }
        .code {
          font-family: 'Courier New', monospace;
          font-size: 36px;
          font-weight: 700;
          color: #3d5a80;
          letter-spacing: 6px;
        }
        .note {
          font-size: 14px;
          color: #737373;
          margin-top: 24px;
        }
        .footer {
          padding: 24px 40px;
          text-align: center;
          background: #fafafa;
          border-top: 1px solid #e5e5e5;
        }
        .footer p {
          font-size: 13px;
          color: #999;
          margin: 0;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 class="logo">Shellex</h1>
        </div>
        <div class="content">
          <h1>Verify your email</h1>
          <p>Hi ${username || "there"}, thanks for signing up. Enter this code to verify your account:</p>
          
          <div class="code-wrapper">
            <div class="code">${code}</div>
          </div>
          
          <p class="note">This code expires in 10 minutes. If you didn't sign up for Shellex, just ignore this email.</p>
        </div>
        <div class="footer">
          <p>Shellex Document Automation © ${new Date().getFullYear()}</p>
        </div>
      </div>
    </body>
  </html>
  `;
}

export function getPasswordResetEmailHtml(code:string, username:string):string {
  return `
  <!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>Reset Your Password</title>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          background: #f5f5f5;
          margin: 0;
          padding: 40px 20px;
        }
        .container {
          max-width: 600px;
          margin: 0 auto;
          background: #ffffff;
          border-radius: 12px;
          overflow: hidden;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }
        .header {
          background: #dc2626;
          padding: 40px 40px 36px;
          text-align: center;
        }
        .logo {
          font-size: 28px;
          font-weight: 700;
          color: #ffffff;
          margin: 0;
          letter-spacing: -0.5px;
        }
        .content {
          padding: 40px;
        }
        h1 {
          font-size: 22px;
          font-weight: 600;
          color: #1a1a1a;
          margin: 0 0 16px 0;
        }
        p {
          font-size: 16px;
          color: #4a4a4a;
          line-height: 1.6;
          margin: 0 0 24px 0;
        }
        .code-wrapper {
          background: #f8f9fa;
          border: 2px solid #e1e4e8;
          border-radius: 8px;
          padding: 24px;
          text-align: center;
          margin: 32px 0;
        }
        .code {
          font-family: 'Courier New', monospace;
          font-size: 36px;
          font-weight: 700;
          color: #3d5a80;
          letter-spacing: 6px;
        }
        .note {
          font-size: 14px;
          color: #737373;
          margin-top: 24px;
        }
        .footer {
          padding: 24px 40px;
          text-align: center;
          background: #fafafa;
          border-top: 1px solid #e5e5e5;
        }
        .footer p {
          font-size: 13px;
          color: #999;
          margin: 0;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 class="logo">Shellex</h1>
        </div>
        <div class="content">
          <h1>Reset your password</h1>
          <p>Hi ${username || "there"}, we got a request to reset your password. Use this code to continue:</p>
          
          <div class="code-wrapper">
            <div class="code">${code}</div>
          </div>
          
          <p class="note">This code expires in 10 minutes. If you didn't request this, ignore this email and your account stays secure.</p>
        </div>
        <div class="footer">
          <p>Shellex Document Automation © ${new Date().getFullYear()}</p>
        </div>
      </div>
    </body>
  </html>
  `;
}