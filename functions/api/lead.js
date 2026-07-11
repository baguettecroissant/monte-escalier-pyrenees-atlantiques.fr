export async function onRequestPost(context) {
  try {
    const formData = await context.request.formData();
    
    const lead = {
      stair_type: formData.get('stair_type') || '',
      timeline: formData.get('timeline') || '',
      zipcode: formData.get('zipcode') || '',
      city: formData.get('city') || '',
      civility: formData.get('civility') || '',
      firstname: formData.get('firstname') || '',
      lastname: formData.get('lastname') || '',
      email: formData.get('email') || '',
      phone: formData.get('phone') || '',
      domain: 'monte-escalier-pyrenees-atlantiques.fr',
      source: 'organic',
      createdAt: new Date().toISOString()
    };

    // Validation
    if (!lead.zipcode.startsWith('64') || lead.zipcode.length !== 5) {
      return new Response('Code postal invalide pour les Pyrénées-Atlantiques (64).', { status: 400 });
    }
    if (!lead.phone || lead.phone.trim().length < 10) {
      return new Response('Numéro de téléphone invalide.', { status: 400 });
    }

    // 1. Send to ViteUnDevis API
    const viteUnDevisKey = '17695301406978e31c715766978e31c715ae';
    const categoryId = 144; // Monte-escalier

    const viteUnDevisPayload = {
      api_key: viteUnDevisKey,
      category_id: categoryId,
      zipcode: lead.zipcode,
      city: lead.city,
      civility: lead.civility,
      firstname: lead.firstname,
      lastname: lead.lastname,
      email: lead.email,
      phone: lead.phone,
      description: `Demande de devis pour un monte-escalier ${lead.stair_type}. Délai estimé : ${lead.timeline}. Site : ${lead.domain}`
    };

    let vudResponseText = '';
    try {
      const vudRes = await fetch('https://v2.viteundevis.com/api/v1/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(viteUnDevisPayload)
      });
      vudResponseText = await vudRes.text();
      console.log('ViteUnDevis response:', vudResponseText);
    } catch (err) {
      console.error('Error sending to ViteUnDevis:', err);
    }

    // 2. Send to Supabase (if keys are in Cloudflare Env)
    const supabaseUrl = context.env.SUPABASE_URL || 'https://nhmvgsrwhjsjnpncpiaj.supabase.co';
    const supabaseKey = context.env.SUPABASE_KEY; // Service role or anon key

    if (supabaseKey) {
      try {
        const supabasePayload = {
          stair_type: lead.stair_type,
          timeline: lead.timeline,
          zipcode: lead.zipcode,
          city: lead.city,
          civility: lead.civility,
          firstname: lead.firstname,
          lastname: lead.lastname,
          email: lead.email,
          phone: lead.phone,
          domain: lead.domain,
          vud_response: vudResponseText,
          created_at: lead.createdAt
        };

        const sbRes = await fetch(`${supabaseUrl}/rest/v1/leads`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`,
            'Prefer': 'return=minimal'
          },
          body: JSON.stringify(supabasePayload)
        });
        console.log('Supabase response status:', sbRes.status);
      } catch (err) {
        console.error('Error saving to Supabase:', err);
      }
    } else {
      console.log('Supabase key not defined. Bypassing Supabase write.');
    }

    // Redirect to confirmation page
    return Response.redirect(`${new URL(context.request.url).origin}/confirmation/`, 303);
  } catch (error) {
    console.error('Fatal lead post error:', error);
    return new Response('Une erreur est survenue lors de l\'enregistrement de votre demande.', { status: 500 });
  }
}
