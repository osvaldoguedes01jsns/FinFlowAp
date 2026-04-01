require('dotenv').config();
const express = require('express');
const crypto  = require('crypto');
const https   = require('https');
const app     = express();

app.use(express.json());

const ACCESS_TOKEN = process.env.MP_ACCESS_TOKEN;
const MP_SECRET    = process.env.MP_SECRET;

// Buscar pagamento na API do Mercado Pago
function buscarPagamento(id) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.mercadopago.com',
      path: `/v1/payments/${id}`,
      method: 'GET',
      headers: { 'Authorization': `Bearer ${ACCESS_TOKEN}` }
    };
    https.get(options, res => {
      let data = '';
      res.on('data', d => data += d);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

// Health check
app.get('/', (req, res) => {
  res.json({ status: 'ok', app: 'FinFlow Webhook', time: new Date() });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Webhook principal
app.post('/webhook/mercadopago', async (req, res) => {
  res.status(200).send('OK'); // Responder imediatamente

  const { type, data } = req.body;
  console.log('\n📩 Webhook:', type, '| ID:', data?.id, '|', new Date().toISOString());

  if (type !== 'payment') return;

  try {
    const pagamento = await buscarPagamento(data.id);
    console.log('Status:', pagamento.status, '| Plano:', pagamento.metadata?.plano, '| Email:', pagamento.payer?.email);

    if (pagamento.status === 'approved') {
      console.log('✅ APROVADO — liberar acesso para:', pagamento.payer?.email);
      // TODO: salvar no Supabase e enviar e-mail de boas-vindas
    } else if (pagamento.status === 'rejected') {
      console.log('❌ REJEITADO — motivo:', pagamento.status_detail);
    } else {
      console.log('⏳ Status:', pagamento.status);
    }
  } catch (err) {
    console.error('Erro:', err.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`\n🚀 FinFlow Webhook rodando na porta ${PORT}\n`));
