export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function wrapCatLayout(heading: string, bodyHtml: string, ctaLabel: string, ctaUrl: string): string {
  const safeUrl = escapeHtml(ctaUrl);
  return `<!doctype html>
<html lang="vi">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:Inter,Arial,sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
      <div style="background:#4f46e5;color:#ffffff;padding:18px 24px;">
        <div style="font-size:16px;font-weight:700;letter-spacing:0.3px;">CAT — Calendar, Agenda, Timeline</div>
      </div>
      <div style="padding:24px;">
        <h2 style="margin:0 0 12px;font-size:18px;color:#0f172a;">${escapeHtml(heading)}</h2>
        ${bodyHtml}
        <div style="margin-top:24px;">
          <a href="${safeUrl}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:10px 18px;border-radius:10px;">
            ${escapeHtml(ctaLabel)}
          </a>
        </div>
      </div>
      <div style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
        Email tự động từ hệ thống CAT. Vui lòng không trả lời email này.
      </div>
    </div>
  </body>
</html>`;
}

export function buildGenericCatEmail(params: {
  subject: string;
  text: string;
  appUrl: string;
  ctaLabel?: string;
}): { subject: string; text: string; html: string } {
  const bodyHtml = `<pre style="font-family:inherit;white-space:pre-wrap;margin:0;font-size:14px;line-height:1.6;color:#334155;">${escapeHtml(params.text)}</pre>`;
  return {
    subject: params.subject,
    text: params.text,
    html: wrapCatLayout(
      params.subject.replace(/^\[CAT\]\s*/, ''),
      bodyHtml,
      params.ctaLabel ?? 'Mở CAT Calendar',
      params.appUrl
    ),
  };
}

export function buildReminderEmail(params: {
  title: string;
  offsetMinutes: number;
  location?: string;
  appointmentId?: string;
  appUrl: string;
}): { subject: string; text: string; html: string } {
  const subject = `[CAT] Nhắc lịch: ${params.title}`;
  const locLine = params.location ? `\nĐịa điểm: ${params.location}` : '';
  const text = `Lịch hẹn "${params.title}" sẽ bắt đầu sau ${params.offsetMinutes} phút.${locLine}`;
  const deepLink = params.appointmentId
    ? `${params.appUrl.replace(/\/$/, '')}/appointments/${params.appointmentId}`
    : params.appUrl;

  const bodyHtml = `<p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#334155;">
    Lịch hẹn <strong>${escapeHtml(params.title)}</strong> sẽ bắt đầu sau <strong>${params.offsetMinutes} phút</strong>.
  </p>${
    params.location
      ? `<p style="margin:0;font-size:13px;color:#475569;"><strong>Địa điểm:</strong> ${escapeHtml(params.location)}</p>`
      : ''
  }`;

  return {
    subject,
    text,
    html: wrapCatLayout('Nhắc nhở lịch hẹn', bodyHtml, 'Xem chi tiết lịch hẹn', deepLink),
  };
}

export function buildMorningDigestEmail(params: {
  localDate: string;
  titles: string[];
  appUrl: string;
}): { subject: string; text: string; html: string } {
  const subject = `[CAT] Lịch trình ngày ${params.localDate}`;
  const text = `Bạn có ${params.titles.length} cuộc hẹn hôm nay (${params.localDate}):\n${params.titles
    .map((t) => `- ${t}`)
    .join('\n')}`;

  const listHtml = params.titles
    .map((t) => `<li style="margin:6px 0;color:#1e293b;font-size:14px;">${escapeHtml(t)}</li>`)
    .join('');

  const bodyHtml = `<p style="margin:0 0 10px;font-size:14px;color:#334155;">
    Bạn có <strong>${params.titles.length}</strong> cuộc hẹn trong ngày <strong>${escapeHtml(params.localDate)}</strong>:
  </p>
  <ul style="margin:0;padding-left:20px;">${listHtml}</ul>`;

  return {
    subject,
    text,
    html: wrapCatLayout(`Tổng hợp lịch ngày ${params.localDate}`, bodyHtml, 'Mở lịch hôm nay', params.appUrl),
  };
}

export function buildPasswordResetEmail(params: {
  token: string;
  appUrl: string;
}): { subject: string; text: string; html: string } {
  const subject = '[CAT] Mã đặt lại mật khẩu';
  const text = `Mã đặt lại mật khẩu CAT của bạn là:\n\n${params.token}\n\nMã này sẽ hết hạn sau 1 giờ.`;
  const bodyHtml = `<p style="margin:0 0 12px;font-size:14px;color:#334155;">
    Bạn vừa yêu cầu đặt lại mật khẩu tài khoản <strong>CAT</strong>. Vui lòng dùng mã bên dưới (hết hạn sau 1 giờ):
  </p>
  <div style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:10px;padding:12px 16px;font-family:monospace;font-size:14px;word-break:break-all;color:#0f172a;">
    ${escapeHtml(params.token)}
  </div>`;

  const loginUrl = `${params.appUrl.replace(/\/$/, '')}/login`;
  return {
    subject,
    text,
    html: wrapCatLayout('Đặt lại mật khẩu', bodyHtml, 'Quay lại trang đăng nhập', loginUrl),
  };
}
