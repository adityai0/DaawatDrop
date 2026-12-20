import crypto from 'node:crypto';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import type { GeoPoint, SurplusItem } from '../types/models.js';

/**
 * Email dispatch and HMAC claim-link signing utility for DaawatDrop.
 * Generates verifiable per-NGO claim URLs and sends sharp, light-mode
 * HTML surplus alerts via Amazon SES with graceful fallback handling.
 */

const sesClient = new SESClient({
  region: process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || 'ap-south-1',
});

const DEFAULT_DEV_SECRET = 'daawatdrop-dev-secret';

function getClaimSecret(): string {
  const secret = process.env.CLAIM_LINK_SECRET?.trim() ?? '';
  if (process.env.AWS_LAMBDA_FUNCTION_NAME) {
    if (secret.length < 24) {
      throw new Error(
        'CLAIM_LINK_SECRET must be set to at least 24 characters in AWS Lambda.',
      );
    }
    return secret;
  }
  return secret || DEFAULT_DEV_SECRET;
}

function getFrontendBaseUrl(): string {
  const raw = process.env.FRONTEND_BASE_URL?.trim() || 'http://localhost:3000';
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('FRONTEND_BASE_URL must be a valid http or https URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('FRONTEND_BASE_URL must use http: or https: protocol.');
  }
  return raw.replace(/\/+$/, '');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateClaimToken(batchId: string, ngoId: string): string {
  return crypto
    .createHmac('sha256', getClaimSecret())
    .update(`${batchId}:${ngoId}`)
    .digest('hex')
    .slice(0, 32);
}

export function verifyClaimToken(batchId: string, ngoId: string, sig?: string): boolean {
  if (!sig || typeof sig !== 'string') {
    return false;
  }

  const trimmedSig = sig.trim();
  const expected = generateClaimToken(batchId, ngoId);
  const actualBuf = Buffer.from(trimmedSig, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');

  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function buildClaimUrl(batchId: string, ngoId: string): string {
  const baseUrl = getFrontendBaseUrl();
  const sig = generateClaimToken(batchId, ngoId);
  return `${baseUrl}/claim/${encodeURIComponent(batchId)}?ngo=${encodeURIComponent(ngoId)}&sig=${sig}`;
}

export interface SendSurplusEmailParams {
  toEmail: string;
  ngoName: string;
  batchId: string;
  eventName: string;
  venue: string;
  city: string;
  totalKg: number;
  estimatedServings: number;
  items: SurplusItem[];
  pickupWindowEnd: string;
  claimUrl: string;
  isEscalation: boolean;
  escalationCount?: number;
  escalationReason?: string;
  tempC?: number;
  location?: GeoPoint;
}

export interface SendSurplusEmailResult {
  sent: boolean;
  messageId?: string;
  error?: string;
}

const KG_PER_SERVING = 0.35;

function formatPickupDeadline(value: string): string {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return value;
  try {
    return (
      new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata',
      }).format(new Date(ms)) + ' IST'
    );
  } catch {
    return value;
  }
}

function hasValidLocation(location?: GeoPoint): location is GeoPoint {
  return Boolean(
    location &&
      typeof location.lat === 'number' &&
      typeof location.lng === 'number' &&
      Number.isFinite(location.lat) &&
      Number.isFinite(location.lng),
  );
}

function buildHtmlEmail(params: SendSurplusEmailParams): string {
  const fontSans =
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const fontMono = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

  const statusBg = params.isEscalation ? '#FFFBEB' : '#F0FDF4';
  const statusBorder = params.isEscalation ? '#FDE68A' : '#BBF7D0';
  const statusText = params.isEscalation ? '#B45309' : '#15803D';
  const statusLabel = params.isEscalation
    ? `ESCALATED PICKUP${params.escalationCount ? ` #${params.escalationCount}` : ''}`
    : 'NEW SURPLUS AVAILABLE';
  const ctaBg = params.isEscalation ? '#D97706' : '#16A34A';
  const formattedDeadline = formatPickupDeadline(params.pickupWindowEnd);

  const escalationReasonLine =
    params.isEscalation && params.escalationReason?.trim()
      ? `<div style="margin-top: 4px; font-family: ${fontSans}; font-size: 13px; font-weight: 400; line-height: 1.4; color: ${statusText};">${escapeHtml(params.escalationReason.trim())}</div>`
      : '';

  const itemRows =
    params.items.length > 0
      ? params.items
          .map((item) => {
            const estServings = Math.floor(item.surplusKg / KG_PER_SERVING);
            return `
                  <tr>
                    <td style="padding: 10px 14px; border-top: 1px solid #E5E5E5; font-family: ${fontSans}; font-size: 14px; line-height: 1.4; color: #0A0A0A;">
                      ${escapeHtml(item.name)} <span style="font-family: ${fontMono}; font-size: 10px; color: ${item.isVeg ? '#15803D' : '#B45309'}; text-transform: uppercase;">${item.isVeg ? 'VEG' : 'NON-VEG'}</span>
                    </td>
                    <td align="right" style="padding: 10px 14px; border-top: 1px solid #E5E5E5; font-family: ${fontMono}; font-size: 13px; line-height: 1.4; color: #0A0A0A; white-space: nowrap;">
                      ${escapeHtml(String(item.surplusKg))} kg
                    </td>
                    <td align="right" style="padding: 10px 14px; border-top: 1px solid #E5E5E5; font-family: ${fontMono}; font-size: 13px; line-height: 1.4; color: #525252; white-space: nowrap;">
                      ~${escapeHtml(String(estServings))}
                    </td>
                  </tr>`;
          })
          .join('')
      : `
                  <tr>
                    <td style="padding: 10px 14px; border-top: 1px solid #E5E5E5; font-family: ${fontSans}; font-size: 14px; line-height: 1.4; color: #525252;">
                      Mixed surplus
                    </td>
                    <td align="right" style="padding: 10px 14px; border-top: 1px solid #E5E5E5; font-family: ${fontMono}; font-size: 13px; line-height: 1.4; color: #0A0A0A; white-space: nowrap;">
                      ${escapeHtml(String(params.totalKg))} kg
                    </td>
                    <td align="right" style="padding: 10px 14px; border-top: 1px solid #E5E5E5; font-family: ${fontMono}; font-size: 13px; line-height: 1.4; color: #525252; white-space: nowrap;">
                      ~${escapeHtml(String(params.estimatedServings))}
                    </td>
                  </tr>`;

  const hasTemp = typeof params.tempC === 'number' && Number.isFinite(params.tempC);
  const validLocation = hasValidLocation(params.location) ? params.location : null;
  const mapsUrl = validLocation
    ? `https://www.google.com/maps/dir/?api=1&destination=${validLocation.lat},${validLocation.lng}&travelmode=driving`
    : '';

  const logisticsRows: string[] = [];
  if (hasTemp) {
    logisticsRows.push(`
                  <tr>
                    <td style="padding: 9px 14px; border-bottom: 1px solid #E5E5E5; font-family: ${fontMono}; font-size: 11px; font-weight: 600; color: #525252; text-transform: uppercase; letter-spacing: 0.06em; width: 150px; vertical-align: top;">
                      Storage / Temp
                    </td>
                    <td style="padding: 9px 14px; border-bottom: 1px solid #E5E5E5; font-family: ${fontMono}; font-size: 13px; color: #0A0A0A;">
                      ${escapeHtml(String(params.tempC))}&deg;C
                    </td>
                  </tr>`);
  }
  if (validLocation && mapsUrl) {
    logisticsRows.push(`
                  <tr>
                    <td style="padding: 9px 14px; border-bottom: 1px solid #E5E5E5; font-family: ${fontMono}; font-size: 11px; font-weight: 600; color: #525252; text-transform: uppercase; letter-spacing: 0.06em; width: 150px; vertical-align: top;">
                      Location
                    </td>
                    <td style="padding: 9px 14px; border-bottom: 1px solid #E5E5E5; font-family: ${fontSans}; font-size: 13px; color: #0A0A0A;">
                      <a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" style="color: ${statusText}; font-weight: 600; text-decoration: underline;">Open in Google Maps &rarr;</a>
                    </td>
                  </tr>`);
  }
  logisticsRows.push(`
                  <tr>
                    <td style="padding: 9px 14px; font-family: ${fontMono}; font-size: 11px; font-weight: 600; color: #525252; text-transform: uppercase; letter-spacing: 0.06em; width: 150px; vertical-align: top;">
                      Notes
                    </td>
                    <td style="padding: 9px 14px; font-family: ${fontSans}; font-size: 13px; line-height: 1.45; color: #525252;">
                      First confirmed claim atomically locks this batch for your NGO.
                    </td>
                  </tr>`);

  const title = params.isEscalation
    ? `Escalated pickup: ${params.totalKg} kg at ${params.venue}`
    : `Surplus pickup: ${params.totalKg} kg at ${params.venue}`;

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin: 0; padding: 0; width: 100%; background-color: #FFFFFF; color: #0A0A0A;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width: 100%; background-color: #FFFFFF; border-collapse: collapse;">
      <tr>
        <td style="padding: 16px 20px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width: 100%; border-collapse: collapse; background-color: #FFFFFF;">
            <!-- 1. Top Brand Bar -->
            <tr>
              <td style="padding: 0 0 14px 0; border-bottom: 1px solid #E5E5E5;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td align="left" style="font-family: ${fontSans}; font-size: 16px; font-weight: 600; line-height: 1.2; color: #0A0A0A; white-space: nowrap;">
                      <span style="display: inline-block; width: 8px; height: 8px; border-radius: 9999px; background-color: #16A34A; margin-right: 8px; vertical-align: middle;"></span><span style="vertical-align: middle;">DaawatDrop</span>
                    </td>
                    <td align="right" style="font-family: ${fontMono}; font-size: 11px; line-height: 1.2; color: #525252; letter-spacing: 0.04em; word-break: break-all;">
                      BATCH ${escapeHtml(params.batchId)}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- 2. Coloured Status Strip -->
            <tr>
              <td style="padding: 18px 0 0 0;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width: 100%; border-collapse: separate; border-spacing: 0; background-color: ${statusBg}; border: 1px solid ${statusBorder}; border-radius: 4px;">
                  <tr>
                    <td style="padding: 10px 14px; font-family: ${fontMono}; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: ${statusText};">
                      ${escapeHtml(statusLabel)}${escalationReasonLine}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- 3. Greeting & Headline -->
            <tr>
              <td style="padding: 20px 0 18px 0;">
                <p style="margin: 0 0 8px 0; font-family: ${fontSans}; font-size: 14px; line-height: 1.5; color: #525252;">
                  Hi <strong style="color: #0A0A0A; font-weight: 600;">${escapeHtml(params.ngoName)}</strong>,
                </p>
                <h1 style="margin: 0 0 6px 0; font-family: ${fontSans}; font-size: 22px; font-weight: 700; line-height: 1.25; color: #0A0A0A;">
                  ${escapeHtml(String(params.totalKg))} kg of fresh food ready for pickup at ${escapeHtml(params.eventName)}
                </h1>
                <p style="margin: 0; font-family: ${fontSans}; font-size: 14px; line-height: 1.45; color: #525252;">
                  ${escapeHtml(params.venue)}, ${escapeHtml(params.city)}
                </p>
              </td>
            </tr>

            <!-- 4. 3-Column Key Metrics Row -->
            <tr>
              <td style="padding: 0 0 18px 0;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width: 100%; border-collapse: separate; border-spacing: 0; background-color: #FAFAFA; border: 1px solid #E5E5E5; border-radius: 4px; overflow: hidden;">
                  <tr>
                    <td width="33%" style="padding: 12px 14px; border-right: 1px solid #E5E5E5; vertical-align: top;">
                      <div style="font-family: ${fontMono}; font-size: 10px; font-weight: 600; color: #525252; text-transform: uppercase; letter-spacing: 0.08em;">Total Weight</div>
                      <div style="margin-top: 4px; font-family: ${fontMono}; font-size: 16px; font-weight: 700; color: ${statusText};">${escapeHtml(String(params.totalKg))} kg</div>
                    </td>
                    <td width="33%" style="padding: 12px 14px; border-right: 1px solid #E5E5E5; vertical-align: top;">
                      <div style="font-family: ${fontMono}; font-size: 10px; font-weight: 600; color: #525252; text-transform: uppercase; letter-spacing: 0.08em;">Est. Meals</div>
                      <div style="margin-top: 4px; font-family: ${fontMono}; font-size: 16px; font-weight: 700; color: #0A0A0A;">~${escapeHtml(String(params.estimatedServings))} servings</div>
                    </td>
                    <td width="34%" style="padding: 12px 14px; vertical-align: top;">
                      <div style="font-family: ${fontMono}; font-size: 10px; font-weight: 600; color: #525252; text-transform: uppercase; letter-spacing: 0.08em;">Pickup Before</div>
                      <div style="margin-top: 4px; font-family: ${fontMono}; font-size: 14px; font-weight: 700; color: #0A0A0A;">${escapeHtml(formattedDeadline)}</div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- 5. Detailed Dish Breakdown Table -->
            <tr>
              <td style="padding: 0 0 18px 0;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width: 100%; border-collapse: separate; border-spacing: 0; border: 1px solid #E5E5E5; border-radius: 4px; overflow: hidden; background-color: #FFFFFF;">
                  <tr style="background-color: #FAFAFA;">
                    <th align="left" style="padding: 9px 14px; font-family: ${fontMono}; font-size: 11px; font-weight: 600; color: #525252; text-transform: uppercase; letter-spacing: 0.06em;">
                      Dish
                    </th>
                    <th align="right" style="padding: 9px 14px; font-family: ${fontMono}; font-size: 11px; font-weight: 600; color: #525252; text-transform: uppercase; letter-spacing: 0.06em; white-space: nowrap;">
                      Qty (kg)
                    </th>
                    <th align="right" style="padding: 9px 14px; font-family: ${fontMono}; font-size: 11px; font-weight: 600; color: #525252; text-transform: uppercase; letter-spacing: 0.06em; white-space: nowrap;">
                      Est. Servings
                    </th>
                  </tr>
                  ${itemRows}
                  <tr style="background-color: #FAFAFA;">
                    <td style="padding: 10px 14px; border-top: 1px solid #E5E5E5; font-family: ${fontMono}; font-size: 12px; font-weight: 700; color: #0A0A0A; text-transform: uppercase; letter-spacing: 0.05em;">
                      Total
                    </td>
                    <td align="right" style="padding: 10px 14px; border-top: 1px solid #E5E5E5; font-family: ${fontMono}; font-size: 13px; font-weight: 700; color: ${statusText}; white-space: nowrap;">
                      ${escapeHtml(String(params.totalKg))} kg
                    </td>
                    <td align="right" style="padding: 10px 14px; border-top: 1px solid #E5E5E5; font-family: ${fontMono}; font-size: 13px; font-weight: 700; color: #0A0A0A; white-space: nowrap;">
                      ~${escapeHtml(String(params.estimatedServings))}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- 6. Pickup & Logistics Details Row -->
            <tr>
              <td style="padding: 0 0 22px 0;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width: 100%; border-collapse: separate; border-spacing: 0; border: 1px solid #E5E5E5; border-radius: 4px; background-color: #FFFFFF;">
                  ${logisticsRows.join('')}
                </table>
              </td>
            </tr>

            <!-- 7. Primary Action Button + Fallback -->
            <tr>
              <td style="padding: 0 0 22px 0;">
                <p style="margin: 0 0 12px 0;">
                  <a href="${escapeHtml(params.claimUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 12px 22px; background-color: ${ctaBg}; border: 1px solid ${ctaBg}; border-radius: 4px; color: #FFFFFF; font-family: ${fontSans}; font-size: 14px; font-weight: 600; line-height: 1.2; text-decoration: none;">Claim surplus pickup &rarr;</a>
                </p>
                <p style="margin: 0; font-family: ${fontMono}; font-size: 12px; line-height: 1.5; color: #525252; word-break: break-all;">
                  If the button does not open, use this direct link:<br />
                  <a href="${escapeHtml(params.claimUrl)}" style="color: #525252; text-decoration: underline;">${escapeHtml(params.claimUrl)}</a>
                </p>
              </td>
            </tr>

            <!-- 8. Compact Footer -->
            <tr>
              <td style="padding: 14px 0 0 0; border-top: 1px solid #E5E5E5;">
                <p style="margin: 0 0 4px 0; font-family: ${fontMono}; font-size: 11px; line-height: 1.5; color: #525252;">
                  DaawatDrop &middot; Surplus Food Rescue &middot; ${escapeHtml(params.city)}
                </p>
                <p style="margin: 0; font-family: ${fontSans}; font-size: 12px; line-height: 1.5; color: #525252;">
                  Signed single-NGO claim link &middot; Do not forward.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function buildTextEmail(params: SendSurplusEmailParams): string {
  const statusLabel = params.isEscalation
    ? `ESCALATED PICKUP${params.escalationCount ? ` #${params.escalationCount}` : ''}`
    : 'NEW SURPLUS AVAILABLE';
  const formattedDeadline = formatPickupDeadline(params.pickupWindowEnd);

  const dishLines =
    params.items.length > 0
      ? params.items
          .map((item) => {
            const estServings = Math.floor(item.surplusKg / KG_PER_SERVING);
            return `- ${item.name} (${item.isVeg ? 'VEG' : 'NON-VEG'}): ${item.surplusKg} kg (~${estServings} servings)`;
          })
          .join('\n')
      : `- Mixed surplus: ${params.totalKg} kg (~${params.estimatedServings} servings)`;

  const lines = [
    `DaawatDrop | BATCH ${params.batchId}`,
    statusLabel,
  ];

  if (params.isEscalation && params.escalationReason?.trim()) {
    lines.push(params.escalationReason.trim());
  }

  lines.push(
    '',
    `Hi ${params.ngoName},`,
    '',
    `${params.totalKg} kg of fresh food ready for pickup at ${params.eventName}`,
    `${params.venue}, ${params.city}`,
    '',
    `Total Weight: ${params.totalKg} kg`,
    `Est. Meals: ~${params.estimatedServings} servings`,
    `Pickup Before: ${formattedDeadline}`,
    '',
    'Dish Breakdown (Qty | Est. Servings):',
    dishLines,
    `Total: ${params.totalKg} kg (~${params.estimatedServings} servings)`,
  );

  if (typeof params.tempC === 'number' && Number.isFinite(params.tempC)) {
    lines.push('', `Storage / Temp: ${params.tempC}°C`);
  }
  if (hasValidLocation(params.location)) {
    lines.push(
      `Location: https://www.google.com/maps/dir/?api=1&destination=${params.location.lat},${params.location.lng}&travelmode=driving`,
    );
  }

  lines.push(
    'Notes: First confirmed claim atomically locks this batch for your NGO.',
    '',
    `Claim surplus pickup: ${params.claimUrl}`,
    '',
    `DaawatDrop · Surplus Food Rescue · ${params.city}`,
    'Signed single-NGO claim link · Do not forward.',
  );

  return lines.join('\n');
}

export async function sendSurplusEmail(
  params: SendSurplusEmailParams,
): Promise<SendSurplusEmailResult> {
  const senderEmail = process.env.SES_SENDER_EMAIL?.trim();
  if (!senderEmail) {
    console.warn('SES_SENDER_EMAIL is not configured; skipping SES email send', {
      batchId: params.batchId,
      toEmail: params.toEmail,
    });
    return { sent: false, error: 'SES_SENDER_EMAIL not configured' };
  }

  const subject = params.isEscalation
    ? `Escalated pickup: ${params.totalKg} kg at ${params.venue} (${params.city})`
    : `Surplus pickup: ${params.totalKg} kg at ${params.venue} (${params.city})`;

  try {
    const response = await sesClient.send(
      new SendEmailCommand({
        Source: senderEmail,
        Destination: {
          ToAddresses: [params.toEmail],
        },
        Message: {
          Subject: {
            Charset: 'UTF-8',
            Data: subject,
          },
          Body: {
            Html: {
              Charset: 'UTF-8',
              Data: buildHtmlEmail(params),
            },
            Text: {
              Charset: 'UTF-8',
              Data: buildTextEmail(params),
            },
          },
        },
      }),
    );

    return {
      sent: true,
      messageId: response.MessageId,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Failed to send SES surplus alert email', {
      batchId: params.batchId,
      toEmail: params.toEmail,
      error: message,
    });
    return { sent: false, error: message };
  }
}
