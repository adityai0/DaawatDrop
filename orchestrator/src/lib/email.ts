import crypto from 'node:crypto';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import type { SurplusItem } from '../types/models.js';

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
  return process.env.CLAIM_LINK_SECRET?.trim() || DEFAULT_DEV_SECRET;
}

function getFrontendBaseUrl(): string {
  const raw = process.env.FRONTEND_BASE_URL?.trim() || 'http://localhost:3000';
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
    .slice(0, 16);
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
}

export interface SendSurplusEmailResult {
  sent: boolean;
  messageId?: string;
  error?: string;
}

function buildHtmlEmail(params: SendSurplusEmailParams): string {
  const badgeBg = params.isEscalation ? '#FFFBEB' : '#F0FDF4';
  const badgeBorder = params.isEscalation ? '#D97706' : '#16A34A';
  const badgeText = params.isEscalation ? '#B45309' : '#15803D';
  const badgeLabel = params.isEscalation
    ? `URGENT ESCALATION${params.escalationCount ? ` #${params.escalationCount}` : ''}`
    : 'SURPLUS AVAILABLE';
  const ctaBg = '#16A34A';

  const itemRows =
    params.items.length > 0
      ? params.items
          .map(
            (item) => `
                <tr>
                  <td style="padding: 10px 12px; border-bottom: 1px solid #E4E4E7; font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 13px; color: #09090B;">
                    ${escapeHtml(item.name)} <span style="font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; color: ${item.isVeg ? '#15803D' : '#B45309'};">[${item.isVeg ? 'VEG' : 'NON-VEG'}]</span>
                  </td>
                  <td align="right" style="padding: 10px 12px; border-bottom: 1px solid #E4E4E7; font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13px; font-weight: 700; color: #09090B;">
                    ${escapeHtml(String(item.surplusKg))} kg
                  </td>
                </tr>`,
          )
          .join('')
      : `
                <tr>
                  <td style="padding: 10px 12px; border-bottom: 1px solid #E4E4E7; font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 13px; color: #52525B;">
                    Mixed Event Surplus
                  </td>
                  <td align="right" style="padding: 10px 12px; border-bottom: 1px solid #E4E4E7; font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13px; font-weight: 700; color: #09090B;">
                    ${escapeHtml(String(params.totalKg))} kg
                  </td>
                </tr>`;

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(badgeLabel)} — DaawatDrop</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #F8FAFC; color: #09090B;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F8FAFC; padding: 28px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width: 100%; max-width: 600px; background-color: #FFFFFF; border: 1px solid #E4E4E7; border-collapse: collapse;">
            <tr>
              <td style="padding: 18px 24px; border-bottom: 1px solid #E4E4E7; background-color: #FFFFFF;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td align="left" style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 18px; font-weight: 800; letter-spacing: -0.02em;">
                      <span style="color: #09090B;">Daawat</span><span style="color: #16A34A;">Drop</span>
                    </td>
                    <td align="right">
                      <span style="display: inline-block; padding: 4px 10px; background-color: ${badgeBg}; border: 1px solid ${badgeBorder}; color: ${badgeText}; font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; font-weight: 700; letter-spacing: 0.06em;">
                        ${escapeHtml(badgeLabel)}
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <tr>
              <td style="padding: 24px;">
                <p style="margin: 0 0 10px 0; font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; color: #16A34A; letter-spacing: 0.08em; text-transform: uppercase;">
                  LIVE RESCUE DISPATCH • ${escapeHtml(params.city)}
                </p>

                <p style="margin: 0 0 14px 0; font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 14px; line-height: 1.5; color: #52525B;">
                  Hello <strong style="color: #09090B;">${escapeHtml(params.ngoName)}</strong>,
                </p>

                <h1 style="margin: 0 0 10px 0; font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 26px; line-height: 1.2; font-weight: 800; letter-spacing: -0.025em; color: #09090B;">
                  ${escapeHtml(String(params.totalKg))} kg Ready (~${escapeHtml(String(params.estimatedServings))} Meals)
                </h1>

                <p style="margin: 0 0 20px 0; font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 14px; line-height: 1.5; color: #52525B;">
                  Event: <strong style="color: #09090B;">${escapeHtml(params.eventName)}</strong><br />
                  Venue: <strong style="color: #09090B;">${escapeHtml(params.venue)}, ${escapeHtml(params.city)}</strong>
                </p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border: 1px solid #E4E4E7; border-collapse: collapse; margin-bottom: 22px;">
                  <tr style="background-color: #F8FAFC;">
                    <th align="left" style="padding: 9px 12px; border-bottom: 1px solid #E4E4E7; font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; color: #52525B; letter-spacing: 0.06em; text-transform: uppercase;">
                      DISH
                    </th>
                    <th align="right" style="padding: 9px 12px; border-bottom: 1px solid #E4E4E7; font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; color: #52525B; letter-spacing: 0.06em; text-transform: uppercase;">
                      QTY
                    </th>
                  </tr>
                  ${itemRows}
                </table>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom: 20px;">
                  <tr>
                    <td align="left">
                      <a href="${escapeHtml(params.claimUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 14px 24px; background-color: ${ctaBg}; border: 1px solid ${ctaBg}; color: #FFFFFF; font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13px; font-weight: 700; letter-spacing: 0.05em; text-decoration: none;">
                        CLAIM SURPLUS PICKUP &rarr;
                      </a>
                    </td>
                  </tr>
                </table>

                <p style="margin: 0; font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; line-height: 1.5; color: #52525B; word-break: break-all;">
                  Unique NGO Claim Link:<br />
                  <a href="${escapeHtml(params.claimUrl)}" style="color: #16A34A; text-decoration: underline;">${escapeHtml(params.claimUrl)}</a>
                </p>
              </td>
            </tr>

            <tr>
              <td style="padding: 16px 24px; border-top: 1px solid #E4E4E7; background-color: #F8FAFC;">
                <p style="margin: 0 0 6px 0; font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; color: #09090B;">
                  BATCH_ID: ${escapeHtml(params.batchId)} &nbsp;|&nbsp; PICKUP_BY: ${escapeHtml(params.pickupWindowEnd)}
                </p>
                <p style="margin: 0; font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 12px; color: #52525B;">
                  First confirmed claim locks the batch atomically.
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
  const statusLine = params.isEscalation
    ? `URGENT ESCALATION${params.escalationCount ? ` #${params.escalationCount}` : ''}`
    : 'SURPLUS AVAILABLE';
  const dishLines =
    params.items.length > 0
      ? params.items.map((item) => `- ${item.name}: ${item.surplusKg} kg`).join('\n')
      : `- Mixed Event Surplus: ${params.totalKg} kg`;

  return [
    `DaawatDrop — ${statusLine}`,
    '',
    `Hello ${params.ngoName},`,
    '',
    `${params.totalKg} kg (~${params.estimatedServings} meals) of surplus food is ready for pickup.`,
    `Event: ${params.eventName}`,
    `Venue: ${params.venue}, ${params.city}`,
    `Pickup Deadline: ${params.pickupWindowEnd}`,
    `Batch ID: ${params.batchId}`,
    '',
    'Dishes:',
    dishLines,
    '',
    `Claim Surplus Pickup: ${params.claimUrl}`,
    '',
    'First confirmed claim locks the batch atomically.',
  ].join('\n');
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

  const subjectPrefix = params.isEscalation ? '[URGENT ESCALATION]' : '[SURPLUS READY]';
  const subject = `${subjectPrefix} ${params.totalKg} kg at ${params.venue} (${params.city}) — DaawatDrop`;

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
