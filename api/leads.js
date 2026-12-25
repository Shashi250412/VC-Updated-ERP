import { createClient } from '@supabase/supabase-js';

const supabase = () => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('CRM database is not configured.');
  }
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false }
  });
};

const clean = (value, max=2000) => typeof value === 'string' ? value.trim().slice(0,max) : '';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    if (!process.env.CRM_ADMIN_TOKEN || req.headers['x-crm-admin-token'] !== process.env.CRM_ADMIN_TOKEN) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    try {
      const { data, error } = await supabase().from('crm_leads')
        .select('id,name,phone,email,company,source,service,requirements,notes,status,priority,channel,created_at')
        .order('created_at', { ascending: false }).limit(1000);
      if (error) throw error;
      return res.status(200).json({ leads: data || [] });
    } catch (error) {
      console.error('CRM lead read failed:', error);
      return res.status(500).json({ error: 'Unable to retrieve chatbot leads.' });
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const secret = process.env.CRM_WEBHOOK_SECRET;
  const auth = req.headers.authorization || '';
  if (!secret || auth !== 'Bearer ' + secret) return res.status(401).json({ error: 'Unauthorized webhook' });

  const body = req.body || {};
  const phone = clean(body.phone, 30);
  if (!phone) return res.status(400).json({ error: 'A phone number is required.' });

  const lead = {
    name: clean(body.name, 120) || null,
    phone,
    email: clean(body.email, 160) || null,
    company: clean(body.company, 160) || 'VISION CREATION',
    source: clean(body.source, 120) || 'AI Chatbot',
    service: clean(body.service, 160) || 'General enquiry',
    requirements: clean(body.requirements, 3000) || null,
    notes: clean(body.notes, 3000) || null,
    status: 'New',
    priority: ['Low','Medium','High'].includes(body.priority) ? body.priority : 'Medium',
    channel: clean(body.channel, 30) || 'website'
  };

  try {
    const client = supabase();
    // Merge repeat messages from the same channel/phone into the existing recent lead.
    const { data: previous, error: lookupError } = await client.from('crm_leads')
      .select('id,requirements,notes').eq('phone', phone).eq('channel', lead.channel)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (lookupError) throw lookupError;
    let result;
    if (previous) {
      const merged = {
        ...lead,
        requirements: [previous.requirements, lead.requirements].filter(Boolean).join('\n').slice(-6000) || null,
        notes: [previous.notes, lead.notes].filter(Boolean).join('\n').slice(-6000) || null
      };
      const { data, error } = await client.from('crm_leads').update(merged).eq('id', previous.id)
        .select('id').single();
      if (error) throw error;
      result = data;
    } else {
      const { data, error } = await client.from('crm_leads').insert(lead).select('id').single();
      if (error) throw error;
      result = data;
    }
    return res.status(200).json({ ok: true, id: result.id });
  } catch (error) {
    console.error('CRM lead insert failed:', error);
    return res.status(500).json({ error: 'Unable to save chatbot lead.' });
  }
}
