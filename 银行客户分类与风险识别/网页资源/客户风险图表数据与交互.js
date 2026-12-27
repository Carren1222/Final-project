(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var colors = {
    blue: '#2864dc', cyan: '#1b9aaa', green: '#189a7d', orange: '#d98a23',
    red: '#db5b62', purple: '#7965c1', ink: '#334158', muted: '#8793a6', line: '#e9edf2'
  };
  var chartInstances = {};
  var activeCategory = 'basic';
  var activeDrawerCustomer = null;
  var customerAiRequest = 0;
  var toastTimer;
  var formatter = new Intl.NumberFormat('zh-CN');

  var riskCustomers = [
    { id: 'CUST·0382', name: '李某', score: 92, level: 'high', type: '信用违约', amount: '28.60 万元', time: '今日 09:42', reason: '连续逾期 92 天，信用评分显著下降', status: '待处理' },
    { id: 'CUST·1076', name: '王某', score: 88, level: 'high', type: '交易异常', amount: '76.20 万元', time: '今日 09:18', reason: '夜间跨地大额交易，偏离历史行为', status: '待处理' },
    { id: 'CUST·2091', name: '周某', score: 84, level: 'high', type: '负债压力', amount: '12.80 万元', time: '今日 08:56', reason: '多头借贷，负债收入比升至 86%', status: '跟进中' },
    { id: 'CUST·4218', name: '陈某', score: 79, level: 'high', type: '交易异常', amount: '53.40 万元', time: '今日 08:31', reason: '短期内多笔集中转出，交易对手异常', status: '待处理' },
    { id: 'CUST·3307', name: '赵某', score: 73, level: 'high', type: '信用违约', amount: '9.60 万元', time: '昨日 17:26', reason: '信用卡连续两期未足额还款', status: '跟进中' },
    { id: 'CUST·5188', name: '刘某', score: 66, level: 'medium', type: '交易异常', amount: '18.90 万元', time: '昨日 16:48', reason: '交易频次较近 90 天均值增长 3.2 倍', status: '待处理' },
    { id: 'CUST·6274', name: '孙某', score: 58, level: 'medium', type: '负债压力', amount: '6.30 万元', time: '昨日 15:12', reason: '新增两笔消费贷款，负债率超过 60%', status: '已核查' },
    { id: 'CUST·7042', name: '吴某', score: 47, level: 'medium', type: '信用违约', amount: '3.20 万元', time: '昨日 14:05', reason: '历史逾期 12 天，近期信用查询增多', status: '已核查' }
  ];

  function tooltipStyle() {
    return {
      backgroundColor: 'rgba(25, 38, 61, .96)', borderWidth: 0, padding: [9, 12],
      textStyle: { color: '#fff', fontSize: 11 }, extraCssText: 'border-radius:7px;box-shadow:0 6px 20px rgba(20,35,60,.16);'
    };
  }

  function axisStyle() {
    return {
      axisLine: { lineStyle: { color: '#e4e9f0' } },
      axisTick: { show: false },
      axisLabel: { color: colors.muted, fontSize: 10, margin: 12 },
      splitLine: { lineStyle: { color: '#edf0f4', type: 'dashed' } }
    };
  }

  function renderChart(id, option, clickHandler) {
    var element = $(id);
    if (!element || !window.echarts) return null;
    if (!chartInstances[id]) chartInstances[id] = echarts.init(element, null, { renderer: 'svg' });
    var chart = chartInstances[id];
    chart.clear();
    chart.setOption(option);
    chart.off('click');
    if (clickHandler) chart.on('click', clickHandler);
    return chart;
  }

  function barOption(labels, values, color, seriesName, unit) {
    var axis = axisStyle();
    return {
      animationDuration: 500,
      grid: { left: 54, right: 25, top: 28, bottom: 48 },
      tooltip: Object.assign(tooltipStyle(), {
        trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(40,100,220,.045)' } },
        formatter: function (items) {
          var item = items[0];
          return item.name + '<br>' + item.marker + seriesName + '：<b>' + formatter.format(item.value) + (unit || '') + '</b>';
        }
      }),
      xAxis: Object.assign({}, axis, { type: 'category', data: labels, splitLine: { show: false }, axisLabel: { color: colors.muted, fontSize: 10, interval: 0 } }),
      yAxis: Object.assign({}, axis, { type: 'value', axisLine: { show: false }, axisLabel: { color: colors.muted, fontSize: 10, formatter: function (v) { return v >= 10000 ? (v / 10000) + '万' : v; } } }),
      series: [{
        name: seriesName, type: 'bar', data: values, barMaxWidth: 34,
        itemStyle: { color: color, borderRadius: [4, 4, 0, 0] },
        emphasis: { itemStyle: { color: color, opacity: .82 } }
      }]
    };
  }

  function pieOption(data, palette, unit) {
    return {
      animationDuration: 500,
      color: palette,
      tooltip: Object.assign(tooltipStyle(), {
        formatter: function (p) { return p.marker + p.name + '<br><b>' + formatter.format(p.value) + (unit || ' 人') + '</b> · ' + p.percent + '%'; }
      }),
      legend: { bottom: 13, left: 'center', itemWidth: 8, itemHeight: 8, itemGap: 14, icon: 'circle', textStyle: { color: colors.muted, fontSize: 10 } },
      series: [{
        type: 'pie', radius: ['40%', '65%'], center: ['50%', '44%'],
        avoidLabelOverlap: true, label: { show: false }, labelLine: { show: false },
        itemStyle: { borderColor: '#fff', borderWidth: 3, borderRadius: 3 },
        emphasis: { scaleSize: 5 }, data: data
      }]
    };
  }

  var categoryDefinitions = {
    basic: {
      title: '基本信息', tag: '客户画像', icon: 'i-users', color: colors.blue, soft: '#edf3ff',
      description: '整合年龄、地区、职业与生命周期信息，形成客户基础画像，并监测客户结构变化。',
      metrics: [
        { label: '客户总数', value: '12,846 人', change: '+3.2%', direction: 'up', note: '较上月' },
        { label: '本月新增客户', value: '486 人', change: '+12.5%', direction: 'up', note: '较上月' },
        { label: '资料完整率', value: '98.6%', change: '+0.4pct', direction: 'up', note: '较上月' }
      ],
      mainTitle: '客户年龄分布', mainDesc: '各年龄段客户数量及结构', sideTitle: '客户地区分布', sideDesc: '按主要服务区域统计',
      insightTitle: '年轻客群增长显著', insight: '26–35 岁客户占比达到 28.2%，本月新增客户中有 41.6% 来自该年龄段。建议结合工资代发、首卡与小额理财场景持续培育。',
      main: function () { return barOption(['18–25岁', '26–35岁', '36–45岁', '46–55岁', '56–65岁', '65岁以上'], [1260, 3620, 3180, 2780, 1430, 576], colors.blue, '客户数', ' 人'); },
      side: function () { return pieOption([{ name: '华东', value: 3580 }, { name: '华南', value: 2920 }, { name: '华北', value: 2410 }, { name: '西部', value: 2210 }, { name: '其他', value: 1726 }], [colors.blue, colors.cyan, colors.purple, colors.orange, '#a7b3c4']); },
      rows: [
        ['青年成长客群', '4,880', '38.0%', '+5.6%', '年龄 18–35 岁，数字渠道偏好明显'],
        ['家庭中坚客群', '3,180', '24.8%', '+2.1%', '年龄 36–45 岁，家庭金融需求集中'],
        ['成熟稳健客群', '2,780', '21.6%', '+0.8%', '年龄 46–55 岁，资产相对稳定'],
        ['养老服务客群', '2,006', '15.6%', '-0.6%', '年龄 56 岁以上，偏好稳健服务']
      ]
    },
    income: {
      title: '收入与资产', tag: '资产洞察', icon: 'i-wallet', color: colors.cyan, soft: '#e9f7f8',
      description: '跟踪客户收入、AUM、存贷款与负债水平，识别资产迁徙和高净值客群机会。',
      metrics: [
        { label: '客户总资产 AUM', value: '36.82 亿元', change: '+5.8%', direction: 'up', note: '较上月' },
        { label: '户均管理资产', value: '28.67 万元', change: '+2.4%', direction: 'up', note: '较上月' },
        { label: '高净值客户', value: '2,418 人', change: '+4.6%', direction: 'up', note: '较上月' }
      ],
      mainTitle: '客户资产规模分布', mainDesc: '按 AUM 区间统计客户数量', sideTitle: '资产构成', sideDesc: '全行客户资产类型占比',
      insightTitle: '中高资产客群持续扩容', insight: '50 万以上资产客户本月净增 106 人，资产增量主要来自理财与基金。建议关注 20–50 万达标临界客群，开展资产提升活动。',
      main: function () { return barOption(['5万以下', '5–20万', '20–50万', '50–100万', '100–300万', '300万以上'], [4380, 4250, 1798, 1270, 786, 362], colors.cyan, '客户数', ' 人'); },
      side: function () { return pieOption([{ name: '存款', value: 1620 }, { name: '理财', value: 1040 }, { name: '基金', value: 560 }, { name: '保险', value: 280 }, { name: '其他', value: 182 }], [colors.cyan, colors.blue, colors.purple, colors.orange, '#a7b3c4'], ' 百万元'); },
      rows: [
        ['大众客群', '8,630', '67.2%', '+1.9%', 'AUM 20 万以下，以存款和支付为主'],
        ['富裕客群', '1,798', '14.0%', '+3.4%', 'AUM 20–50 万，理财配置意愿提升'],
        ['高净值客群', '2,056', '16.0%', '+4.2%', 'AUM 50–300 万，适合多元资产配置'],
        ['私行潜力客群', '362', '2.8%', '+7.1%', 'AUM 300 万以上，关注专属服务']
      ]
    },
    credit: {
      title: '信用与风险', tag: '风险画像', icon: 'i-credit', color: colors.red, soft: '#fff0f1',
      description: '融合信用评分、逾期、负债和违约标签，展示风险客群分布及信用质量变化。',
      metrics: [
        { label: '平均信用评分', value: '682 分', change: '+3 分', direction: 'up', note: '较上月' },
        { label: '高风险客户', value: '326 人', change: '+8.3%', direction: 'down', note: '较上月' },
        { label: '贷款逾期率', value: '1.18%', change: '+0.07pct', direction: 'down', note: '较上月' }
      ],
      mainTitle: '信用评分分布', mainDesc: '客户信用评分区间与人数', sideTitle: '信用风险构成', sideDesc: '风险等级客户数量',
      insightTitle: '低评分与逾期信号叠加', insight: '信用评分低于 550 分的客户中，31.7% 同时存在逾期记录。建议对高风险客户采用差异化额度管理，并优先人工复核多重风险信号。',
      main: function () { return barOption(['550以下', '550–599', '600–649', '650–699', '700–749', '750以上'], [486, 982, 1860, 3280, 3610, 2628], colors.red, '客户数', ' 人'); },
      side: function () { return pieOption([{ name: '低风险', value: 10758 }, { name: '中风险', value: 1762 }, { name: '高风险', value: 326 }], [colors.green, colors.orange, colors.red]); },
      rows: [
        ['优质信用客群', '6,238', '48.6%', '+1.2%', '评分 700 以上，还款记录稳定'],
        ['正常信用客群', '4,328', '33.7%', '+2.7%', '评分 600–699，整体风险可控'],
        ['关注信用客群', '1,954', '15.2%', '-1.8%', '评分 550–599 或存在轻度逾期'],
        ['重点风险客群', '326', '2.5%', '+8.3%', '评分偏低并叠加逾期或高负债']
      ]
    },
    transaction: {
      title: '交易与产品行为', tag: '行为分析', icon: 'i-activity', color: colors.purple, soft: '#f2effc',
      description: '观察交易金额、频次、渠道和产品持有行为，发现活跃变化与异常交易信号。',
      metrics: [
        { label: '本月交易金额', value: '8.64 亿元', change: '+6.4%', direction: 'up', note: '较上月' },
        { label: '活跃客户率', value: '78.4%', change: '+4.2pct', direction: 'up', note: '较上月' },
        { label: '户均持有产品', value: '2.6 个', change: '+0.2 个', direction: 'up', note: '较上月' }
      ],
      mainTitle: '交易金额与活跃客户趋势', mainDesc: '近 6 个月客户交易行为变化', sideTitle: '产品持有分布', sideDesc: '各产品类型覆盖客户数',
      insightTitle: '活跃提升但异常交易需关注', insight: '本月交易金额与活跃客户同步增长，手机银行贡献了 68.4% 的交易笔数。异常时段大额交易预警较上月增加 9 起，建议结合交易对手进一步核查。',
      main: function () {
        var axis = axisStyle();
        return {
          animationDuration: 500, grid: { left: 52, right: 52, top: 40, bottom: 45 },
          legend: { top: 8, right: 20, itemWidth: 12, itemHeight: 7, textStyle: { color: colors.muted, fontSize: 10 } },
          tooltip: Object.assign(tooltipStyle(), { trigger: 'axis' }),
          xAxis: Object.assign({}, axis, { type: 'category', data: ['7月', '8月', '9月', '10月', '11月', '12月'], splitLine: { show: false } }),
          yAxis: [
            Object.assign({}, axis, { type: 'value', name: '亿元', nameTextStyle: { color: colors.muted, fontSize: 9 }, axisLine: { show: false } }),
            Object.assign({}, axis, { type: 'value', name: '活跃率', max: 100, nameTextStyle: { color: colors.muted, fontSize: 9 }, axisLine: { show: false }, splitLine: { show: false }, axisLabel: { color: colors.muted, fontSize: 10, formatter: '{value}%' } })
          ],
          series: [
            { name: '交易金额（亿元）', type: 'bar', data: [6.82, 7.14, 6.95, 7.68, 8.12, 8.64], barWidth: 25, itemStyle: { color: colors.purple, borderRadius: [4, 4, 0, 0] } },
            { name: '活跃客户率', type: 'line', yAxisIndex: 1, data: [69.2, 70.8, 71.5, 72.6, 74.2, 78.4], smooth: true, symbol: 'circle', symbolSize: 7, lineStyle: { width: 2.5, color: colors.cyan }, itemStyle: { color: colors.cyan, borderColor: '#fff', borderWidth: 2 } }
          ]
        };
      },
      side: function () { return pieOption([{ name: '借记卡', value: 9680 }, { name: '信用卡', value: 6240 }, { name: '理财', value: 4380 }, { name: '贷款', value: 2960 }, { name: '基金', value: 2180 }], [colors.purple, colors.blue, colors.cyan, colors.orange, colors.green], ' 人'); },
      rows: [
        ['高活跃客群', '4,286', '33.4%', '+6.8%', '月均交易 20 笔以上，多渠道活跃'],
        ['稳定交易客群', '5,786', '45.0%', '+2.3%', '交易频率和金额相对稳定'],
        ['低活跃客群', '1,932', '15.0%', '-3.1%', '近 30 天交易频次明显下降'],
        ['流失预警客群', '842', '6.6%', '+0.9%', '连续 60 天无有效交易']
      ]
    },
    value: {
      title: '业务价值', tag: '价值分层', icon: 'i-star', color: colors.orange, soft: '#fff6e8',
      description: '从收入贡献、产品渗透和生命周期评估客户价值，支持差异化经营与资源配置。',
      metrics: [
        { label: '高价值客户', value: '2,418 人', change: '+4.6%', direction: 'up', note: '较上月' },
        { label: '高价值贡献占比', value: '62.8%', change: '+1.8pct', direction: 'up', note: '较上月' },
        { label: '成长潜力客户', value: '1,864 人', change: '+7.2%', direction: 'up', note: '较上月' }
      ],
      mainTitle: '客户价值分层', mainDesc: '不同价值层级客户数量', sideTitle: '收入贡献结构', sideDesc: '各价值客群贡献占比',
      insightTitle: '成长客群转化空间较大', insight: '成长潜力客户已持有平均 2.1 个产品，但 AUM 仅达到高价值客群的 28.6%。建议优先筛选收入稳定、资产临界达标的客户进行交叉经营。',
      main: function () { return barOption(['基础价值', '成长潜力', '高价值', '战略价值', '睡眠待激活'], [6134, 1864, 2056, 362, 2430], colors.orange, '客户数', ' 人'); },
      side: function () { return pieOption([{ name: '基础价值', value: 9.2 }, { name: '成长潜力', value: 14.8 }, { name: '高价值', value: 43.6 }, { name: '战略价值', value: 19.2 }, { name: '睡眠待激活', value: 13.2 }], ['#a7b3c4', colors.cyan, colors.orange, colors.purple, colors.green], '%'); },
      rows: [
        ['战略价值客群', '362', '2.8%', '+7.1%', '高贡献、高资产，适合专属经营'],
        ['高价值客群', '2,056', '16.0%', '+4.2%', '贡献稳定，产品配置较完整'],
        ['成长潜力客群', '1,864', '14.5%', '+7.2%', '收入稳定，具备资产提升空间'],
        ['基础及待激活客群', '8,564', '66.7%', '+1.3%', '以标准化服务和低成本触达为主']
      ]
    },
    other: {
      title: '其他数据', tag: '服务与偏好', icon: 'i-layers', color: colors.green, soft: '#eaf8f4',
      description: '汇总渠道偏好、客户反馈、服务响应与满意度数据，补充客户体验分析视角。',
      metrics: [
        { label: '数字渠道使用率', value: '91.2%', change: '+2.1pct', direction: 'up', note: '较上月' },
        { label: '客户满意度', value: '4.6 / 5分', change: '+0.2', direction: 'up', note: '较上月' },
        { label: '本月客户投诉', value: '42 件', change: '-16.0%', direction: 'up', note: '较上月' }
      ],
      mainTitle: '数字渠道活跃趋势', mainDesc: '近 6 个月手机银行活跃率', sideTitle: '服务渠道偏好', sideDesc: '客户主要服务渠道分布',
      insightTitle: '线上服务体验持续改善', insight: '手机银行活跃率连续六个月提升，客户投诉量环比下降 16%。老年客群对网点与电话渠道仍有较高依赖，建议保留适老化人工服务能力。',
      main: function () {
        var axis = axisStyle();
        return {
          animationDuration: 500, grid: { left: 52, right: 28, top: 32, bottom: 45 },
          tooltip: Object.assign(tooltipStyle(), { trigger: 'axis', formatter: function (items) { return items[0].name + '<br>' + items[0].marker + '手机银行活跃率：<b>' + items[0].value + '%</b>'; } }),
          xAxis: Object.assign({}, axis, { type: 'category', boundaryGap: false, data: ['7月', '8月', '9月', '10月', '11月', '12月'], splitLine: { show: false } }),
          yAxis: Object.assign({}, axis, { type: 'value', min: 60, max: 95, axisLine: { show: false }, axisLabel: { color: colors.muted, fontSize: 10, formatter: '{value}%' } }),
          series: [{ name: '手机银行活跃率', type: 'line', data: [68.4, 72.1, 75.8, 79.6, 83.2, 87.6], smooth: true, symbol: 'circle', symbolSize: 8, lineStyle: { color: colors.green, width: 3 }, itemStyle: { color: colors.green, borderColor: '#fff', borderWidth: 2 }, areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(24,154,125,.22)' }, { offset: 1, color: 'rgba(24,154,125,.015)' }] } } }]
        };
      },
      side: function () { return pieOption([{ name: '手机银行', value: 7560 }, { name: '网点', value: 2180 }, { name: '电话银行', value: 1320 }, { name: '网上银行', value: 1080 }, { name: '其他', value: 706 }], [colors.green, colors.blue, colors.orange, colors.purple, '#a7b3c4']); },
      rows: [
        ['数字优先客群', '7,560', '58.8%', '+5.4%', '主要使用手机银行，线上响应较好'],
        ['网点偏好客群', '2,180', '17.0%', '-2.8%', '偏好面对面服务，适老需求较多'],
        ['电话服务客群', '1,320', '10.3%', '-0.7%', '关注人工服务和问题处理效率'],
        ['混合渠道客群', '1,786', '13.9%', '+1.2%', '根据业务类型跨渠道办理']
      ]
    }
  };

  function levelName(level) { return level === 'high' ? '高风险' : level === 'medium' ? '中风险' : '低风险'; }
  function statusClass(status) { return status === '待处理' ? 'pending' : status === '跟进中' ? 'working' : 'done'; }

  function renderAlerts() {
    var html = riskCustomers.slice().sort(function (a, b) { return b.score - a.score; }).slice(0, 4).map(function (customer) {
      return '<button class="alert-item" data-customer-id="' + customer.id + '">' +
        '<span class="alert-score">' + customer.score + '</span><span class="alert-main"><span class="alert-name">' + customer.name + ' · ' + customer.type + '</span><span class="alert-reason">' + customer.reason + '</span></span><span class="alert-time">' + customer.time.replace('今日 ', '') + '</span></button>';
    }).join('');
    $('alertList').innerHTML = html;
  }

  function filteredRiskCustomers() {
    var level = $('riskLevelFilter').value;
    var type = $('riskTypeFilter').value;
    var search = $('riskSearch').value.trim().toLowerCase();
    return riskCustomers.filter(function (customer) {
      var matchesSearch = !search || customer.id.toLowerCase().indexOf(search) > -1 || customer.name.toLowerCase().indexOf(search) > -1;
      return matchesSearch && (level === 'all' || customer.level === level) && (type === 'all' || customer.type === type);
    }).sort(function (a, b) { return b.score - a.score; });
  }

  function renderRiskTable() {
    var customers = filteredRiskCustomers();
    $('riskResultCount').textContent = '共 ' + customers.length + ' 条重点风险记录';
    if (!customers.length) {
      $('riskTableBody').innerHTML = '<tr><td colspan="9" class="empty-row">未找到符合条件的客户，请调整筛选条件</td></tr>';
      return;
    }
    $('riskTableBody').innerHTML = customers.map(function (customer) {
      var scoreColor = customer.level === 'high' ? colors.red : customer.level === 'medium' ? colors.orange : colors.green;
      return '<tr>' +
        '<td><div class="customer-cell"><span class="customer-avatar">' + customer.name.charAt(0) + '</span><div><strong>' + customer.name + '</strong><small>' + customer.id + '</small></div></div></td>' +
        '<td><span class="tag tag-' + customer.level + '">' + levelName(customer.level) + '</span></td>' +
        '<td>' + customer.type + '</td>' +
        '<td><div class="score-cell"><strong>' + customer.score + '</strong><span class="score-track"><span class="score-fill" style="display:block;width:' + customer.score + '%;background:' + scoreColor + '"></span></span></div></td>' +
        '<td title="' + customer.reason + '">' + customer.reason + '</td><td>' + customer.amount + '</td><td>' + customer.time + '</td>' +
        '<td><span class="status ' + statusClass(customer.status) + '">' + customer.status + '</span></td>' +
        '<td><button class="row-action" data-customer-id="' + customer.id + '">查看详情</button></td></tr>';
    }).join('');
  }

  function riskPieOption() {
    return {
      animationDuration: 500, color: [colors.green, colors.orange, colors.red],
      tooltip: Object.assign(tooltipStyle(), { formatter: function (p) { return p.marker + p.name + '<br><b>' + formatter.format(p.value) + ' 人</b> · ' + p.percent + '%'; } }),
      graphic: [
        { type: 'text', left: 'center', top: '35%', style: { text: '12,846', fill: colors.ink, fontSize: 22, fontWeight: 650 } },
        { type: 'text', left: 'center', top: '51%', style: { text: '客户总数', fill: colors.muted, fontSize: 10 } }
      ],
      series: [{
        type: 'pie', radius: ['55%', '76%'], center: ['50%', '47%'],
        label: { show: false }, labelLine: { show: false },
        itemStyle: { borderColor: '#fff', borderWidth: 4, borderRadius: 4 },
        emphasis: { scaleSize: 5 },
        data: [{ name: '低风险', value: 10758 }, { name: '中风险', value: 1762 }, { name: '高风险', value: 326 }]
      }]
    };
  }

  var trendSets = {
    '12': { labels: ['7月', '8月', '9月', '10月', '11月', '12月'], amounts: [6.82, 7.14, 6.95, 7.68, 8.12, 8.64], risks: [248, 261, 255, 279, 301, 326] },
    '11': { labels: ['6月', '7月', '8月', '9月', '10月', '11月'], amounts: [6.55, 6.82, 7.14, 6.95, 7.68, 8.12], risks: [232, 248, 261, 255, 279, 301] },
    '10': { labels: ['5月', '6月', '7月', '8月', '9月', '10月'], amounts: [6.31, 6.55, 6.82, 7.14, 6.95, 7.68], risks: [226, 232, 248, 261, 255, 279] }
  };

  function trendOption(month) {
    var data = trendSets[month];
    var axis = axisStyle();
    return {
      animationDuration: 500, grid: { left: 53, right: 53, top: 28, bottom: 46 },
      tooltip: Object.assign(tooltipStyle(), { trigger: 'axis', axisPointer: { type: 'line', lineStyle: { color: '#cdd7e6' } } }),
      xAxis: Object.assign({}, axis, { type: 'category', data: data.labels, boundaryGap: false, splitLine: { show: false } }),
      yAxis: [
        Object.assign({}, axis, { type: 'value', name: '交易金额（亿元）', min: 0, max: 10, nameTextStyle: { color: colors.muted, fontSize: 9, padding: [0, 0, 8, 0] }, axisLine: { show: false } }),
        Object.assign({}, axis, { type: 'value', name: '高风险客户（人）', min: 0, max: 400, nameTextStyle: { color: colors.muted, fontSize: 9 }, axisLine: { show: false }, splitLine: { show: false } })
      ],
      series: [
        { name: '交易金额', type: 'line', data: data.amounts, smooth: true, symbol: 'circle', symbolSize: 7, lineStyle: { color: colors.blue, width: 2.5 }, itemStyle: { color: colors.blue, borderColor: '#fff', borderWidth: 2 }, areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(40,100,220,.19)' }, { offset: 1, color: 'rgba(40,100,220,.015)' }] } } },
        { name: '高风险客户', type: 'line', yAxisIndex: 1, data: data.risks, smooth: true, symbol: 'circle', symbolSize: 7, lineStyle: { color: colors.red, width: 2 }, itemStyle: { color: colors.red, borderColor: '#fff', borderWidth: 2 } }
      ]
    };
  }

  function renderOverviewCharts() {
    renderChart('riskPie', riskPieOption(), function (params) {
      var level = params.name === '高风险' ? 'high' : params.name === '中风险' ? 'medium' : 'low';
      filterAndGoToRisk(level);
    });
    renderChart('trendChart', trendOption($('monthSelect').value));
  }

  function resizeCharts() {
    Object.keys(chartInstances).forEach(function (key) {
      var chart = chartInstances[key];
      if (chart && chart.getDom().offsetParent !== null) chart.resize();
    });
  }

  function setActiveNav(id) {
    document.querySelectorAll('.nav-item').forEach(function (item) { item.classList.remove('active'); });
    if ($(id)) $(id).classList.add('active');
  }

  function closeMobileNav() {
    $('sidebar').classList.remove('open');
    $('mobileOverlay').classList.remove('open');
  }

  function showOverview(shouldScroll) {
    $('categoryView').classList.add('hidden');
    $('overviewView').classList.remove('hidden');
    $('breadcrumbCurrent').textContent = '客户风险驾驶舱';
    document.querySelectorAll('.side-category').forEach(function (item) { item.classList.remove('active'); });
    setActiveNav('overviewNav');
    closeMobileNav();
    if (shouldScroll !== false) window.scrollTo({ top: 0, behavior: 'smooth' });
    requestAnimationFrame(resizeCharts);
  }

  function showRisk(level) {
    showOverview(false);
    if (level) $('riskLevelFilter').value = level;
    renderRiskTable();
    setActiveNav('riskNav');
    setTimeout(function () { $('riskPanel').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30);
  }

  function filterAndGoToRisk(level) { showRisk(level); }

  function openCategory(key) {
    var definition = categoryDefinitions[key];
    if (!definition) return;
    activeCategory = key;
    $('overviewView').classList.add('hidden');
    $('categoryView').classList.remove('hidden');
    $('breadcrumbCurrent').textContent = definition.title;
    $('categoryTitle').textContent = definition.title;
    $('categoryDescription').textContent = definition.description;
    $('categoryTag').textContent = definition.tag;
    $('categoryHero').style.setProperty('--hero-color', definition.color);
    $('categoryHero').style.setProperty('--hero-soft', definition.soft);
    $('categoryHeroIcon').innerHTML = '<svg class="icon"><use href="#' + definition.icon + '"></use></svg>';
    $('categoryMainTitle').textContent = definition.mainTitle;
    $('categoryMainDesc').textContent = definition.mainDesc;
    $('categorySideTitle').textContent = definition.sideTitle;
    $('categorySideDesc').textContent = definition.sideDesc;
    $('categoryInsightTitle').textContent = definition.insightTitle;
    $('categoryInsight').textContent = definition.insight;
    $('categoryMetrics').innerHTML = definition.metrics.map(function (metric) {
      return '<article class="detail-metric"><div class="detail-metric-label">' + metric.label + '</div><div class="detail-metric-value">' + metric.value + '</div><div class="detail-metric-change"><span class="' + (metric.direction === 'up' ? 'change-up' : 'change-down') + '">' + metric.change + '</span> ' + metric.note + '</div></article>';
    }).join('');
    $('categoryTableBody').innerHTML = definition.rows.map(function (row) {
      var changeClass = row[3].charAt(0) === '+' ? 'positive' : row[3].charAt(0) === '-' ? 'negative' : '';
      return '<tr><td><strong style="color:#344158;font-weight:600">' + row[0] + '</strong></td><td>' + row[1] + '</td><td>' + row[2] + '</td><td class="' + changeClass + '">' + row[3] + '</td><td style="white-space:normal;min-width:260px">' + row[4] + '</td></tr>';
    }).join('');
    document.querySelectorAll('.side-category').forEach(function (item) { item.classList.toggle('active', item.dataset.category === key); });
    setActiveNav('categoryNav');
    closeMobileNav();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    requestAnimationFrame(function () {
      renderChart('categoryMainChart', definition.main());
      renderChart('categorySideChart', definition.side());
    });
  }

  function escapeHTML(value) {
    var entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) { return entities[character]; });
  }

  function aiLoadingHTML(message) {
    return '<div class="ai-loading"><span class="ai-spinner"></span><span>' + escapeHTML(message) + '</span></div>';
  }

  function renderAIResult(container, result) {
    var factors = result.riskFactors.length ? result.riskFactors.map(function (factor) {
      return '<div class="ai-factor"><strong>' + escapeHTML(factor.title) + '</strong><p>' + escapeHTML(factor.evidence) + '</p></div>';
    }).join('') : '<p>模型未识别出足够的风险因素，请结合明细人工核查。</p>';
    var recommendations = result.recommendations.length ? result.recommendations.map(function (item) {
      return '<li>' + escapeHTML(item) + '</li>';
    }).join('') : '<li>请由分析师结合业务资料进行人工复核。</li>';
    container.innerHTML = '<p class="ai-summary">' + escapeHTML(result.summary) + '</p><h4 class="ai-section-title">主要风险与关注点</h4>' + factors + '<h4 class="ai-section-title">人工复核建议</h4><ol class="ai-recommendations">' + recommendations + '</ol><div class="ai-disclaimer">AI 生成，仅供辅助参考，不构成授信或风险处置决定。</div>';
  }

  async function requestAI(endpoint, payload) {
    var response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error(data.error || 'AI 分析请求失败，请稍后重试');
    return data;
  }

  async function generatePortfolioAI() {
    var button = $('portfolioAiButton');
    var panel = $('portfolioAiPanel');
    var month = $('monthSelect').value;
    var trend = trendSets[month];
    var highRisk = trend.risks[trend.risks.length - 1];
    panel.classList.remove('hidden');
    button.disabled = true;
    $('portfolioAiContent').innerHTML = aiLoadingHTML('DeepSeek 正在分析当前组合风险，请稍候…');
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    try {
      var result = await requestAI('/api/ai/portfolio-report', { summary: {
        month: '2026年' + Number(month) + '月',
        totalCustomers: 12846,
        highRiskCustomers: highRisk,
        highRiskRate: Number((highRisk / 12846 * 100).toFixed(2)),
        monthlyHighRisk: trend.labels.map(function (label, index) { return { month: label, value: trend.risks[index] }; })
      } });
      renderAIResult($('portfolioAiContent'), result);
    } catch (error) {
      $('portfolioAiContent').innerHTML = '<div class="ai-error">' + escapeHTML(error.message) + '</div>';
    } finally {
      button.disabled = false;
    }
  }

  async function generateCustomerAI() {
    if (!activeDrawerCustomer) return;
    var customer = activeDrawerCustomer;
    var requestId = ++customerAiRequest;
    var button = $('drawerAiButton');
    button.disabled = true;
    $('drawerAiPanel').classList.remove('hidden');
    $('drawerAiContent').innerHTML = aiLoadingHTML('DeepSeek 正在生成客户风险解读…');
    try {
      var result = await requestAI('/api/ai/customer-interpretation', { customer: {
        id: customer.id, score: customer.score, level: customer.level, riskType: customer.type, reasons: [customer.reason]
      } });
      if (requestId === customerAiRequest) renderAIResult($('drawerAiContent'), result);
    } catch (error) {
      if (requestId === customerAiRequest) $('drawerAiContent').innerHTML = '<div class="ai-error">' + escapeHTML(error.message) + '</div>';
    } finally {
      if (requestId === customerAiRequest) button.disabled = false;
    }
  }

  function openDrawer(id) {
    var customer = riskCustomers.find(function (item) { return item.id === id; });
    if (!customer) return;
    activeDrawerCustomer = customer;
    customerAiRequest += 1;
    $('drawerAiButton').disabled = false;
    $('drawerAiPanel').classList.add('hidden');
    $('drawerAiContent').innerHTML = '';
    var levelColor = customer.level === 'high' ? colors.red : customer.level === 'medium' ? colors.orange : colors.green;
    $('drawerName').textContent = customer.name;
    $('drawerId').textContent = customer.id;
    $('drawerScore').textContent = customer.score;
    $('drawerScoreRing').style.background = 'conic-gradient(' + levelColor + ' ' + (customer.score * 3.6) + 'deg, #e9edf2 0)';
    $('drawerLevel').className = 'tag tag-' + customer.level;
    $('drawerLevel').textContent = levelName(customer.level);
    $('drawerType').textContent = customer.type;
    $('drawerAmount').textContent = customer.amount;
    $('drawerTime').textContent = customer.time;
    $('drawerStatus').textContent = customer.status;
    var factorMap = {
      '信用违约': [['还款逾期信号', Math.min(96, customer.score + 3)], ['信用评分变化', Math.max(40, customer.score - 8)], ['外部信用查询', Math.max(30, customer.score - 25)]],
      '交易异常': [['异常大额交易', Math.min(97, customer.score + 4)], ['交易频次偏离', Math.max(42, customer.score - 7)], ['异常时段行为', Math.max(35, customer.score - 18)]],
      '负债压力': [['负债收入比', Math.min(96, customer.score + 6)], ['多头借贷信号', Math.max(42, customer.score - 6)], ['还款能力变化', Math.max(35, customer.score - 20)]]
    };
    $('drawerFactors').innerHTML = factorMap[customer.type].map(function (factor) {
      return '<div class="factor"><div class="factor-head"><span>' + factor[0] + '</span><strong>' + factor[1] + '%</strong></div><div class="factor-track"><div class="factor-fill" style="width:' + factor[1] + '%;background:' + levelColor + '"></div></div></div>';
    }).join('');
    $('drawerTimeline').innerHTML = '<div class="timeline-item"><strong>' + customer.reason + '</strong><span>' + customer.time + ' · 风险规则引擎</span></div><div class="timeline-item"><strong>客户行为偏离个人历史基线</strong><span>昨日 22:10 · 行为监测</span></div><div class="timeline-item"><strong>客户风险评分进入观察区间</strong><span>3 日前 · 信用风险监测</span></div>';
    var advice = {
      '信用违约': '建议优先核实还款状态与资金情况，评估额度调整必要性，并持续监测后续逾期变化。',
      '交易异常': '建议核验交易背景与交易对手，结合设备、地点和历史行为进行人工复核。',
      '负债压力': '建议核查新增负债与收入稳定性，评估偿付能力，避免风险敞口继续扩大。'
    };
    $('drawerAdvice').textContent = advice[customer.type];
    $('followButton').textContent = customer.status === '跟进中' ? '已在跟进中' : '标记跟进';
    $('followButton').disabled = customer.status === '跟进中';
    $('drawerOverlay').classList.add('open');
    $('riskDrawer').classList.add('open');
    syncBodyLock();
  }

  function closeDrawer() {
    $('drawerOverlay').classList.remove('open');
    $('riskDrawer').classList.remove('open');
    activeDrawerCustomer = null;
    syncBodyLock();
  }

  function openModal(id) { $(id).classList.add('open'); syncBodyLock(); }
  function closeModal(id) { $(id).classList.remove('open'); syncBodyLock(); }
  function syncBodyLock() {
    var hasOpenLayer = document.querySelector('.overlay.open') || $('riskDrawer').classList.contains('open');
    document.body.style.overflow = hasOpenLayer ? 'hidden' : '';
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    $('toastText').textContent = message;
    $('toast').classList.add('show');
    toastTimer = setTimeout(function () { $('toast').classList.remove('show'); }, 2800);
  }

  function csvCell(value) {
    var text = String(value == null ? '' : value);
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function downloadCSV(filename, rows) {
    var content = '\ufeff' + rows.map(function (row) { return row.map(csvCell).join(','); }).join('\r\n');
    var blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportRiskData() {
    var rows = [['客户编号', '客户称呼', '风险等级', '风险类型', '风险评分', '主要命中原因', '涉及金额', '识别时间', '处理状态']];
    filteredRiskCustomers().forEach(function (c) { rows.push([c.id, c.name, levelName(c.level), c.type, c.score, c.reason, c.amount, c.time, c.status]); });
    downloadCSV('衡安银行_风险客户清单_2026年' + $('monthSelect').value + '月.csv', rows);
    showToast('风险客户清单已导出');
  }

  function parseCSV(text) {
    var rows = [], row = [], field = '', quoted = false;
    for (var i = 0; i < text.length; i++) {
      var char = text[i];
      if (char === '"') {
        if (quoted && text[i + 1] === '"') { field += '"'; i++; }
        else quoted = !quoted;
      } else if (char === ',' && !quoted) {
        row.push(field); field = '';
      } else if ((char === '\n' || char === '\r') && !quoted) {
        if (char === '\r' && text[i + 1] === '\n') i++;
        row.push(field); field = '';
        if (row.some(function (cell) { return cell !== ''; })) rows.push(row);
        row = [];
      } else field += char;
    }
    row.push(field);
    if (row.some(function (cell) { return cell !== ''; })) rows.push(row);
    return rows;
  }

  function handleCSVFile(file) {
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) { showToast('请选择 CSV 格式文件'); return; }
    if (file.size > 10 * 1024 * 1024) { showToast('文件超过 10 MB，请拆分后重试'); return; }
    file.text().then(function (text) {
      var rows = parseCSV(text.replace(/^\ufeff/, ''));
      if (rows.length < 2 || rows[0].length < 2) { showToast('未读取到有效数据，请检查文件格式'); return; }
      var headers = rows[0];
      var previewRows = rows.slice(1, 6);
      var headRow = document.createElement('tr');
      headers.forEach(function (header) { var th = document.createElement('th'); th.textContent = header || '未命名字段'; headRow.appendChild(th); });
      $('previewHead').replaceChildren(headRow);
      $('previewBody').replaceChildren();
      previewRows.forEach(function (row) {
        var tr = document.createElement('tr');
        headers.forEach(function (_, index) { var td = document.createElement('td'); td.textContent = row[index] || '—'; tr.appendChild(td); });
        $('previewBody').appendChild(tr);
      });
      $('filePreviewName').textContent = file.name + ' · ' + formatter.format(rows.length - 1) + ' 条记录（预览前 5 条）';
      $('filePreview').classList.remove('hidden');
      $('uploadZone').classList.add('hidden');
      showToast('CSV 文件解析完成，可查看字段预览');
    }).catch(function () { showToast('文件读取失败，请确认文件可访问'); });
  }

  function clearCSVFile() {
    $('csvFile').value = '';
    $('filePreview').classList.add('hidden');
    $('uploadZone').classList.remove('hidden');
    $('previewHead').replaceChildren();
    $('previewBody').replaceChildren();
  }

  function calculateManualRisk(event) {
    event.preventDefault();
    var credit = Number($('manualCredit').value);
    var overdue = Number($('manualOverdue').value);
    var debt = Number($('manualDebt').value);
    var amount = Number($('manualAmount').value);
    var night = Number($('manualNight').value);
    var creditPoints = credit < 550 ? 30 : credit < 600 ? 26 : credit < 650 ? 20 : credit < 700 ? 11 : credit < 750 ? 4 : 0;
    var overduePoints = overdue >= 90 ? 35 : overdue >= 30 ? 24 : overdue > 0 ? 12 : 0;
    var debtPoints = debt >= 80 ? 22 : debt >= 60 ? 14 : debt >= 40 ? 6 : 0;
    var amountPoints = amount >= 100 ? 8 : amount >= 50 ? 5 : 0;
    var nightPoints = night >= 5 ? 15 : night >= 3 ? 10 : night >= 1 ? 4 : 0;
    var score = Math.min(98, 12 + creditPoints + overduePoints + debtPoints + amountPoints + nightPoints);
    var level = score >= 70 ? 'high' : score >= 45 ? 'medium' : 'low';
    var reasons = [];
    if (creditPoints >= 20) reasons.push('信用评分偏低');
    if (overduePoints >= 12) reasons.push('存在 ' + overdue + ' 天逾期记录');
    if (debtPoints >= 14) reasons.push('负债收入比达到 ' + debt + '%');
    if (nightPoints >= 10) reasons.push('异常时段大额交易较多');
    if (!reasons.length) reasons.push('主要指标处于正常区间，建议保持常规监测');
    var levelColor = level === 'high' ? colors.red : level === 'medium' ? colors.orange : colors.green;
    $('manualScore').textContent = score + ' 分';
    $('manualScore').style.color = levelColor;
    $('manualLevel').className = 'tag tag-' + level;
    $('manualLevel').textContent = levelName(level);
    $('manualReason').textContent = ($('manualName').value.trim() || '该客户') + '：' + reasons.join('；') + '。建议' + (level === 'high' ? '优先人工复核并采取风险缓释措施。' : level === 'medium' ? '纳入观察名单并持续跟踪。' : '按现有策略进行常规监测。');
    $('manualResult').classList.remove('hidden');
    $('manualResult').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // 总览与分类导航
  $('overviewNav').addEventListener('click', function () { showOverview(); });
  $('categoryNav').addEventListener('click', function () {
    var list = $('sideCategories');
    var isOpen = list.classList.toggle('open');
    $('categoryNav').classList.toggle('expanded', isOpen);
    if (!$('categoryView').classList.contains('hidden')) return;
    showOverview(false);
    setActiveNav('categoryNav');
    setTimeout(function () { $('categoryPanel').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30);
  });
  $('riskNav').addEventListener('click', function () { showRisk(); });
  $('importNav').addEventListener('click', function () { closeMobileNav(); openModal('importModal'); });
  $('backOverview').addEventListener('click', function () { showOverview(); });
  document.querySelectorAll('[data-category]').forEach(function (button) {
    button.addEventListener('click', function () { openCategory(button.dataset.category); });
  });
  document.querySelectorAll('[data-risk-filter]').forEach(function (button) {
    button.addEventListener('click', function () { filterAndGoToRisk(button.dataset.riskFilter); });
  });
  $('viewTodayRisk').addEventListener('click', function () { filterAndGoToRisk('high'); });
  $('viewAllRisk').addEventListener('click', function () { $('riskLevelFilter').value = 'all'; showRisk(); });
  $('portfolioAiButton').addEventListener('click', generatePortfolioAI);
  $('closePortfolioAi').addEventListener('click', function () { $('portfolioAiPanel').classList.add('hidden'); });

  // 风险筛选与详情
  ['riskSearch', 'riskLevelFilter', 'riskTypeFilter'].forEach(function (id) {
    $(id).addEventListener(id === 'riskSearch' ? 'input' : 'change', renderRiskTable);
  });
  $('riskTableBody').addEventListener('click', function (event) {
    var button = event.target.closest('[data-customer-id]');
    if (button) openDrawer(button.dataset.customerId);
  });
  $('alertList').addEventListener('click', function (event) {
    var button = event.target.closest('[data-customer-id]');
    if (button) openDrawer(button.dataset.customerId);
  });
  $('closeDrawer').addEventListener('click', closeDrawer);
  $('closeDrawerBottom').addEventListener('click', closeDrawer);
  $('drawerOverlay').addEventListener('click', closeDrawer);
  $('drawerAiButton').addEventListener('click', generateCustomerAI);
  $('followButton').addEventListener('click', function () {
    if (!activeDrawerCustomer) return;
    activeDrawerCustomer.status = '跟进中';
    $('drawerStatus').textContent = activeDrawerCustomer.status;
    $('followButton').textContent = '已在跟进中';
    $('followButton').disabled = true;
    renderRiskTable();
    showToast('已将 ' + activeDrawerCustomer.name + ' 标记为跟进中');
  });
  $('scanButton').addEventListener('click', function () {
    var button = $('scanButton');
    button.disabled = true;
    button.querySelector('span').textContent = '识别中…';
    setTimeout(function () {
      button.disabled = false;
      button.querySelector('span').textContent = '重新识别';
      var now = new Date();
      $('dataFreshText').textContent = '数据更新于 今日 ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
      showToast('识别完成：扫描 12,846 位客户，发现 326 位高风险客户');
    }, 850);
  });
  $('manualButton').addEventListener('click', function () { openModal('manualModal'); });
  $('manualForm').addEventListener('submit', calculateManualRisk);

  // 月份与导出
  $('monthSelect').addEventListener('change', function () {
    var month = this.value;
    var amount = trendSets[month].amounts[5];
    $('transactionKpi').innerHTML = amount.toFixed(2) + '<small>亿元</small>';
    renderChart('trendChart', trendOption(month));
    showToast('已切换至 2026 年 ' + Number(month) + ' 月数据');
  });
  $('exportButton').addEventListener('click', exportRiskData);
  $('categoryExport').addEventListener('click', function () {
    var definition = categoryDefinitions[activeCategory];
    var rows = [['客群分层', '客户数（人）', '客户占比', '环比变化', '特征解读']].concat(definition.rows);
    downloadCSV('衡安银行_' + definition.title + '_分类数据.csv', rows);
    showToast(definition.title + '分类数据已导出');
  });

  // 本地数据导入
  $('importButton').addEventListener('click', function () { openModal('importModal'); });
  $('chooseFile').addEventListener('click', function () { $('csvFile').click(); });
  $('csvFile').addEventListener('change', function () { handleCSVFile(this.files[0]); });
  $('clearFile').addEventListener('click', clearCSVFile);
  $('uploadZone').addEventListener('dragover', function (event) { event.preventDefault(); this.classList.add('dragging'); });
  $('uploadZone').addEventListener('dragleave', function () { this.classList.remove('dragging'); });
  $('uploadZone').addEventListener('drop', function (event) { event.preventDefault(); this.classList.remove('dragging'); handleCSVFile(event.dataTransfer.files[0]); });
  $('downloadTemplate').addEventListener('click', function () {
    downloadCSV('客户数据导入模板.csv', [
      ['customer_id', 'name', 'age', 'region', 'annual_income', 'aum', 'credit_score', 'overdue_days', 'debt_ratio', 'monthly_transaction_amount'],
      ['CUST0001', '示例客户', '35', '华东', '180000', '260000', '680', '0', '36', '32000']
    ]);
    showToast('CSV 字段模板已下载');
  });
  document.querySelectorAll('[data-close]').forEach(function (button) {
    button.addEventListener('click', function () { closeModal(button.dataset.close); });
  });
  ['importModal', 'manualModal'].forEach(function (id) {
    $(id).addEventListener('click', function (event) { if (event.target === this) closeModal(id); });
  });

  // 通用操作
  $('menuButton').addEventListener('click', function () { $('sidebar').classList.add('open'); $('mobileOverlay').classList.add('open'); });
  $('mobileOverlay').addEventListener('click', closeMobileNav);
  $('noticeButton').addEventListener('click', function () { showToast('今日新增 18 条高风险预警，可在重点风险清单中查看'); });
  $('helpButton').addEventListener('click', function () { showToast('点击分类卡片查看图表；点击风险客户查看可解释评分详情'); });
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    closeDrawer();
    closeModal('importModal');
    closeModal('manualModal');
    closeMobileNav();
  });
  window.addEventListener('resize', function () { requestAnimationFrame(resizeCharts); });

  renderAlerts();
  renderRiskTable();
  renderOverviewCharts();
})();
