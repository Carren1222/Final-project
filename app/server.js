const path = require('path');
const express = require('express');

const app = express();
const root = __dirname;
require('dotenv').config({ path: path.join(root, '.env') });
const port = Number(process.env.PORT || 3000);
const apiKey = process.env.DEEPSEEK_API_KEY;
const baseURL = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, '');
const model = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, deepSeekConfigured: Boolean(apiKey) });
});

function cleanText(value, maxLength = 180) {
  return String(value == null ? '' : value).trim().slice(0, maxLength);
}

function cleanNumber(value, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : 0;
}

function cleanCustomer(input) {
  return {
    id: cleanText(input.id, 40),
    score: cleanNumber(input.score, 0, 100),
    level: ['high', 'medium', 'low'].includes(input.level) ? input.level : 'unknown',
    riskType: cleanText(input.riskType, 60),
    reasons: Array.isArray(input.reasons) ? input.reasons.slice(0, 6).map(item => cleanText(item, 160)) : []
  };
}

function cleanPortfolio(input) {
  return {
    month: cleanText(input.month, 20),
    totalCustomers: cleanNumber(input.totalCustomers),
    highRiskCustomers: cleanNumber(input.highRiskCustomers),
    highRiskRate: cleanNumber(input.highRiskRate, 0, 100),
    monthlyHighRisk: Array.isArray(input.monthlyHighRisk) ? input.monthlyHighRisk.slice(0, 12).map(item => ({
      month: cleanText(item.month, 20),
      value: cleanNumber(item.value)
    })) : []
  };
}

async function requestDeepSeek(kind, payload) {
  if (!apiKey) {
    const error = new Error('尚未配置 DeepSeek API Key');
    error.status = 503;
    throw error;
  }

  const subject = kind === 'customer' ? '单个客户的已计算风险结果' : '客户组合的已汇总风险指标';
  const response = await fetch(`${baseURL}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 1000,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `你是银行零售金融风险分析助手。分析对象是${subject}。只能依据输入数据分析，不得编造事实，不得作出授信或处置决定。输出严格 JSON，不要 Markdown：{"summary":"不超过120字的客观摘要","riskFactors":[{"title":"风险或关注点","evidence":"对应的输入数据依据"}],"recommendations":["不超过4条供分析师人工复核的建议"]}。风险因素最多4项；证据不足时明确说明。`
        },
        { role: 'user', content: JSON.stringify(payload) }
      ]
    }),
    signal: AbortSignal.timeout(45000)
  });

  if (!response.ok) {
    const error = new Error(response.status === 401 ? 'DeepSeek 认证失败，请检查本地 API Key' : response.status === 402 ? 'DeepSeek 账户余额或额度不足' : 'DeepSeek 服务暂时不可用');
    error.status = response.status === 429 ? 429 : 502;
    throw error;
  }

  const data = await response.json();
  let content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!content) throw new Error('DeepSeek 未返回分析内容');
  content = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const result = JSON.parse(content);

  return {
    summary: cleanText(result.summary, 500),
    riskFactors: Array.isArray(result.riskFactors) ? result.riskFactors.slice(0, 4).map(item => ({
      title: cleanText(item.title, 100),
      evidence: cleanText(item.evidence, 240)
    })) : [],
    recommendations: Array.isArray(result.recommendations) ? result.recommendations.slice(0, 4).map(item => cleanText(item, 240)) : [],
    generatedAt: new Date().toISOString()
  };
}

app.post('/api/ai/customer-interpretation', async (req, res) => {
  if (!req.body || typeof req.body.customer !== 'object' || req.body.customer === null) {
    return res.status(400).json({ error: '请提供客户风险数据' });
  }
  try {
    res.json(await requestDeepSeek('customer', cleanCustomer(req.body.customer)));
  } catch (error) {
    const status = error.name === 'AbortError' || error.name === 'TimeoutError' ? 504 : error.status || 502;
    res.status(status).json({ error: status === 504 ? 'DeepSeek 响应超时，请稍后重试' : error.message });
  }
});

app.post('/api/ai/portfolio-report', async (req, res) => {
  if (!req.body || typeof req.body.summary !== 'object' || req.body.summary === null) {
    return res.status(400).json({ error: '请提供组合汇总数据' });
  }
  try {
    res.json(await requestDeepSeek('portfolio', cleanPortfolio(req.body.summary)));
  } catch (error) {
    const status = error.name === 'AbortError' || error.name === 'TimeoutError' ? 504 : error.status || 502;
    res.status(status).json({ error: status === 504 ? 'DeepSeek 响应超时，请稍后重试' : error.message });
  }
});

app.get('/', (req, res) => res.sendFile(path.join(root, '银行客户分类与风险识别.html')));
app.get('/银行客户分类与风险识别.html', (req, res) => res.sendFile(path.join(root, '银行客户分类与风险识别.html')));
app.use('/assets', express.static(path.join(root, '网页资源'), { dotfiles: 'deny' }));
app.get('/favicon.ico', (req, res) => res.status(204).end());
app.use((req, res) => res.status(404).json({ error: '资源不存在' }));

app.listen(port, '127.0.0.1', () => {
  console.log(`银行风险驾驶舱已启动：http://127.0.0.1:${port}`);
  console.log(`DeepSeek 配置状态：${apiKey ? '已配置' : '未配置'}`);
});
