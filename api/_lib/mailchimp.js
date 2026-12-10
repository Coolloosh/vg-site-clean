// Pure Mailchimp helpers for api/subscribe.js (Marketing API v3).
import crypto from 'node:crypto';

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;

export function isValidEmail(email) {
  return typeof email === 'string' && email.length <= 254 && EMAIL_RE.test(email);
}

export function subscriberHash(email) {
  return crypto.createHash('md5').update(email.trim().toLowerCase()).digest('hex');
}

/** Build the Mailchimp PUT body. Exported for tests. */
export function buildMemberPayload({ email, firstName, lastName, zip }, env = process.env) {
  const mergeFields = {};
  if (firstName) mergeFields.FNAME = firstName;
  if (lastName) mergeFields.LNAME = lastName;
  // The audience's ADDRESS merge field (used by the old Render form) rejects
  // partial addresses, so ZIP is only sent when a text merge tag is configured.
  const zipTag = (env.MAILCHIMP_ZIP_MERGE_FIELD || '').trim();
  if (zip && zipTag) mergeFields[zipTag] = zip;

  return {
    email_address: email,
    status_if_new: 'pending', // double opt-in; existing members keep their status
    ...(Object.keys(mergeFields).length && { merge_fields: mergeFields }),
  };
}

export function mailchimpConfig(env = process.env) {
  const apiKey = env.MAILCHIMP_API_KEY;
  const audienceId = env.MAILCHIMP_AUDIENCE_ID;
  const serverPrefix = env.MAILCHIMP_SERVER_PREFIX || (apiKey?.includes('-') ? apiKey.split('-').pop() : '');
  if (!apiKey || !audienceId || !serverPrefix || !/^[a-z0-9]+$/i.test(serverPrefix)) return null;
  return {
    base: `https://${serverPrefix}.api.mailchimp.com/3.0/lists/${encodeURIComponent(audienceId)}`,
    auth: `Basic ${Buffer.from(`anystring:${apiKey}`).toString('base64')}`,
  };
}
