---
layout: page
title: 媒体
permalink: /press/
description: 记录主流官媒、头部科技媒体、深度产业智库、科技播客对张振尧及其项目的专访与报道，并提供官方媒体资料包 (Press Kit)。
nav: true
nav_order: 5
---

<style>
  .press-top-jump {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.75rem;
    padding: 0.65rem 0.9rem;
    margin-bottom: 1.5rem;
    border: 1px solid var(--global-divider-color);
    border-radius: 0.375rem;
    background-color: var(--global-card-bg-color);
    font-size: 0.9rem;
  }

  .press-top-jump-note {
    color: var(--global-text-color-light);
    margin: 0;
  }

  .press-jump-link {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.35rem 0.8rem;
    border-radius: 0.375rem;
    border: 1px solid var(--global-theme-color);
    color: var(--global-theme-color) !important;
    font-size: 0.85rem;
    font-weight: 500;
    text-decoration: none !important;
    white-space: nowrap;
    transition: background-color 0.15s ease, color 0.15s ease;
  }

  .press-jump-link:hover,
  .press-jump-link:hover span,
  .press-jump-link:hover i {
    background-color: var(--global-theme-color);
    color: #ffffff !important;
    text-decoration: none !important;
  }

  html[data-theme="dark"] .press-jump-link:hover,
  html[data-theme="dark"] .press-jump-link:hover span,
  html[data-theme="dark"] .press-jump-link:hover i {
    color: #0f172a !important;
  }

  .press-jump-link:focus-visible,
  .press-kit-copy-btn:focus-visible,
  .press-kit-quickbar-links a:focus-visible {
    outline: 2px solid var(--global-theme-color);
    outline-offset: 2px;
  }

  #press-kit {
    scroll-margin-top: 5.5rem;
    border: 1px solid var(--global-divider-color);
    border-radius: 0.5rem;
    background-color: var(--global-card-bg-color);
    color: var(--global-text-color);
    padding: 1.75rem;
  }

  .press-kit-title {
    margin-top: 0;
    margin-bottom: 0.5rem;
    padding-bottom: 0.6rem;
    border-bottom: 1px solid var(--global-divider-color);
    color: var(--global-text-color);
    font-weight: 700;
  }

  .press-kit-subtitle {
    color: var(--global-text-color-light);
    font-size: 0.92rem;
    margin-bottom: 1rem;
  }

  .press-kit-quickbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.75rem 1rem;
    padding: 0.7rem 0.95rem;
    margin-top: 0.75rem;
    border: 1px solid var(--global-divider-color);
    border-radius: 0.375rem;
    background-color: var(--global-bg-color);
  }

  .press-kit-quickbar-left {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.65rem;
  }

  .press-kit-wechat-label {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.92rem;
    font-weight: 500;
    color: var(--global-text-color);
  }

  .press-kit-wechat-icon {
    color: #07c160;
    font-size: 1.05rem;
  }

  .press-kit-quickbar-right {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.85rem;
  }

  .press-kit-quickbar-links {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.9rem;
    font-size: 0.85rem;
  }

  .press-kit-quickbar-links a {
    color: var(--global-text-color-light);
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .press-kit-quickbar-links a:hover {
    color: var(--global-theme-color);
  }

  .press-kit-qr-slot {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding-left: 0.75rem;
    border-left: 1px solid var(--global-divider-color);
  }

  .press-kit-qr-img {
    width: 48px;
    height: 48px;
    border-radius: 0.25rem;
    border: 1px solid var(--global-divider-color);
    object-fit: cover;
  }

  .press-kit-copy-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    padding: 0.3rem 0.7rem;
    font-size: 0.8rem;
    font-weight: 500;
    line-height: 1.25;
    border-radius: 0.3rem;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
  }

  .press-kit-copy-primary {
    background-color: var(--global-theme-color);
    color: #ffffff !important;
    border: 1px solid var(--global-theme-color);
  }

  .press-kit-copy-primary span,
  .press-kit-copy-primary i {
    color: #ffffff !important;
  }

  .press-kit-copy-primary:hover {
    opacity: 0.9;
  }

  html[data-theme="dark"] .press-kit-copy-primary,
  html[data-theme="dark"] .press-kit-copy-primary span,
  html[data-theme="dark"] .press-kit-copy-primary i {
    color: #0f172a !important;
  }

  .press-kit-copy-outline,
  .press-kit-copy-outline span,
  .press-kit-copy-outline i {
    color: var(--global-theme-color) !important;
  }

  .press-kit-copy-outline {
    background-color: transparent;
    border: 1px solid var(--global-theme-color);
  }

  .press-kit-copy-outline:hover {
    background-color: color-mix(in srgb, var(--global-theme-color) 10%, transparent);
  }

  .press-kit-copy-btn[data-copied="true"].press-kit-copy-outline {
    background-color: color-mix(in srgb, var(--global-theme-color) 12%, transparent);
  }

  .press-kit-bio-section {
    margin-top: 1.6rem;
  }

  .press-kit-bio-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-bottom: 0.65rem;
  }

  .press-kit-bio-header h5 {
    margin: 0;
    font-weight: 700;
    color: var(--global-text-color);
  }

  .press-kit-oneliner {
    margin: 0;
    padding: 0.75rem 1rem;
    border-left: 4px solid var(--global-theme-color);
    background-color: var(--global-bg-color);
    color: var(--global-text-color);
    border-radius: 0 0.375rem 0.375rem 0;
    font-size: 0.96rem;
    line-height: 1.7;
  }

  .press-kit-bio-box {
    padding: 0.9rem 1rem;
    border: 1px solid var(--global-divider-color);
    border-radius: 0.375rem;
    background-color: var(--global-bg-color);
    color: var(--global-text-color);
    font-size: 0.93rem;
    line-height: 1.75;
  }

  .press-kit-table {
    background-color: var(--global-bg-color);
    color: var(--global-text-color);
  }

  .press-kit-sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  @media (max-width: 576px) {
    #press-kit {
      padding: 1.15rem;
    }

    .press-kit-qr-slot {
      padding-left: 0;
      border-left: 0;
    }
  }
</style>

<div class="press-top-jump">
  <p class="press-top-jump-note">媒体采访、播客邀约与会议主办方？可直接获取标准化简介、肖像照与微信联络方式。</p>
  <a href="#press-kit" class="press-jump-link" aria-label="直达媒体资料包">
    <i class="fa-solid fa-box-open" aria-hidden="true"></i>
    <span>直达媒体资料包</span>
  </a>
</div>

### 🏛️ 国家级权威主流媒体报道

---

#### 1. 人民网 (People's Daily Online)

- **报道主题**：**《00后浓度超60%！小红书首届黑客松巅峰赛收官，创客机械臂斩获大奖》**
- **发布时间**：2026.04
- **核心内容**：报道张振尧团队在上海张江人工智能创新小镇举办的首届小红书黑客松巅峰赛中，48小时内从零到一“手搓”出基于七轴机械臂与视觉大模型的智能理容机器人，在200人同场竞技中斩获硬件赛道三等奖，展现青年 AI 原生创客的极端敏捷交付力。
- **报道出处**：<a href="http://sh.people.com.cn/n2/2026/0412/c134768-41549854.html" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读人民网报道原文</a>

---

#### 2. 北京日报 (Beijing Daily) / 客户端

- **报道主题**：**《国内首个物理AI黑客松在海淀举办，打造“永不落幕”的具身智能生态》**
- **发布时间**：2026.07
- **核心内容**：报道首届“探月计划·Physical AI黑客松”在中关村（海淀）具身智能创新产业园东升科技园落幕。作为**赛事主理人**及零零后科技CEO，张振尧接受北京日报专访，强调48小时黑客松只是起点，通过长期生态社群触达、硬件补给与商业对接，助力硬核技术跨越“从实验室到市场”的鸿沟。
- **报道出处**：<a href="https://xinwen.bjd.com.cn/content/s6a559f2dd5de3eb735084bde.html" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读北京日报专访原文</a>

---

#### 3. 海淀融媒 (Haidian Media)

- **报道主题**：**《海淀东升：探月计划·Physical AI黑客松落幕，见证具身智能青年力量》**
- **发布时间**：2026.07
- **核心内容**：海淀区官方融媒报道全球顶尖高校与科技企业 200 余名青年极客同场封闭开发，张振尧作为赛事主理人分享如何打造从算法到实体硬件真机闭环的极客孵化平台。
- **报道出处**：<a href="https://hdb.bjhdnet.cn/hdb/content/202607/14/c63222.html" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读海淀融媒报道原文</a>

---

#### 4. 解放日报 · 上观新闻 (Shanghai Observer)

- **报道主题**：**《世界人工智能大会（WAIC 2026）现场：一人公司与年轻超级个体的具身智能探索》**
- **发布时间**：2026.07
- **核心内容**：作为青年 AI 原生开发者与“一人公司 / 超级个体（OPC）”的代表，张振尧携升级版“吹了么”具身机械臂亮相 2026 世界人工智能大会（WAIC）小红书展台，现场展示大模型驱动的自动化空间追踪与物理世界服务落地。
- **报道出处**：<a href="https://www.jfdaily.com/staticsg/res/html/web/newsDetail.html?id=1085048" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读解放日报特写原文</a>

---

#### 5. China Daily (中国日报)

- **报道主题**：**《Young Innovators Redefine AI-native Hardware at Global Stage》**
- **核心内容**：英文专题报道中国年轻一代极客工程师如何将前沿大语言模型与多自由度机械臂结合，解决日常生活中的实际物理交互痛点。
- **报道出处**：<a href="https://cn.chinadaily.com.cn/a/202603/20/WS69bceffea310942cc49a4211.html" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读中国日报报道原文</a>

---

#### 6. 北京化工大学官方宣传 / 创业者长篇专稿

- **报道主题**：**《在程序和建模中精进，在求真与务实中探索——北京化工大学创业者张振尧的奋斗记》**
- **发布时间**：2020.10
- **核心内容**：北化新闻网与国家大学科技园深度长篇特写，系统回顾张振尧从大一创立“新干线”解决师生电子设备痛点、成立零零后科技入选中关村高新技术企业，到带着科研扎根安徽乡村、以自研“屋必安”系统为 4,784 户建档立卡贫困户建立住房档案并落实 985 户低保户危房改造，助力石台县退出贫困县序列的求真务实创业奋斗历程。
- **报道出处**：<a href="https://news.buct.edu.cn/" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 查看北化官方奋斗记专访</a>

---

### 🎥 头部科技媒体深度对话与行业纵深

---

#### 1. 腾讯科技 · 《具身之路》第二期特邀嘉宾直播访谈

- **栏目形式**：腾讯科技具身智能系列深度直播对话
- **对话主题**：**《机器人通用化还需要多久？》**
- **对谈嘉宾**：张振尧（具身智能极客开发者 / “九只机器狗”主人）× 赵哲伦（维他动力）
- **核心议题**：从第一线硬件开发与算法工程师视角，深入探讨具身智能从实验室走向大众的“硬件生死线”、机器人跨平台软件中间件演进，以及年轻一代极客对物理 AI 平民化的探索。
- **报道出处**：<a href="https://36kr.com/p/3271005551976577" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 查看腾讯科技直播精编专文</a>

---

#### 2. 腾讯新闻 · 前沿深度评测报道

- **报道主题**：**《大模型极限高压实测：如何用物理引擎终结AI的“物理幻觉”？》**
- **发布时间**：2026.08
- **核心观点**：张振尧作为具身智能一线开发者受邀参与实测，分享结合物理仿真引擎验证大模型动作输出的工程经验，深度拆解多智能体（Multi-Agent）在自动化工作流与机器人决策中的工程闭环。
- **报道出处**：<a href="https://news.qq.com/rain/a/20260826A05R7600" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读腾讯新闻深度实测报道</a>

---

#### 3. 扬子晚报 · 紫牛新闻深度调研

- **报道主题**：**《人形机器人走进千家万户还要多久？一线从业者透视养老护理刚需场景》**
- **发布时间**：2026.09
- **核心分析**：结合机器人二次开发与真实应用反馈，剖析人形机器人从展厅走向家庭的落地路径，重点解读外骨骼、智能移位机、大小便护理机器人等养老辅助硬件的工程可行性。
- **报道出处**：<a href="https://www.yzwb.net/news/jiangsu/nanjing/202609/t20260912_391955.html" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读紫牛新闻深度专访</a>

---

#### 4. 钛媒体 (TMTPost) 深度调研报道

- **报道主题**：**《人形机器人商业化冰火两重天：一线创业者的租赁与应用实录》**
- **报道切入**：结合张振尧在四足机器狗与人形机器人租赁、多机型二次开发测试中的真实一线数据，深度剖析机器人订单闲置率、技术泡沫与场景真实落地的痛点。
- **报道出处**：<a href="https://www.tmtpost.com/" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读钛媒体深度专稿</a>

---

#### 5. 虎嗅网 (Huxiu) 深度产业专稿

- **报道主题**：**《人形机器人半程马拉松与 AI 硬件的落地生死线》**
- **探讨核心**：从工程鲁棒性、关节力矩冲击吸收、地面接触模型与散热换电逻辑，拆解当前具身智能整机硬件在动态高负荷环境下的物理边界。
- **报道出处**：<a href="https://www.huxiu.com/article/4851853.html" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读虎嗅网产业特稿原文</a>

---

#### 6. 新华报业 · 科技周刊 / 腾讯新闻深度连线

- **报道主题**：**《影石跨界入局摄影机器人：消费电子巨头重塑机器人产业链？》**
- **探讨核心**：作为硬件工程师与具身智能创业者受邀深度解读，剖析消费级高精度防抖云台、供应链优势与自研伺服关节如何赋能新一代摄影机器人形态。
- **报道出处**：<a href="http://jsjjb.xhby.net/pc/con/202505/09/content_1446314.html" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读新华报业访谈报道原文</a>

---

#### 7. 优设网 (UISDC) 前沿观察

- **报道主题**：**《AI 时代的超级个体与一人公司：软硬件全栈极客开发实录》**
- **核心内容**：收录张振尧作为 AI 原生创客与硬件极客从工业设计、模型调度到产品落地的创新方法论与开发手记。
- **报道出处**：<a href="https://www.uisdc.com/hangye/ai-assistant-report-20260322-2303" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读优设网超级个体专访</a>

---

#### 8. 雷科技 · 硬件与黑客松深度评测

- **报道主题**：**《48小时从零手搓！七轴模块化具身机械臂深度解析》**
- **核心内容**：全方位评测“吹了么”具身理容机械臂的模块化快拆机构、手眼协同视觉算法与大模型交互逻辑。
- **报道出处**：<a href="https://www.leikeji.com/news/37626.html" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读雷科技硬件评测原文</a>

---

#### 9. 新京报 · 前沿技术深度分析

- **报道主题**：**《具身前沿：小鹏机器人 IRON 核心技术及专利整理》**
- **核心内容**：系统剖析人形机器人机械关节自由度、驱动拓扑、传感器选型及相关发明专利布局。
- **报道出处**：<a href="https://www.bjnews.com.cn/" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读新京报前沿深度拆解</a>

---

#### 10. 掘金开发者社区 (Juejin) 前沿技术专栏

- **专栏主题**：**《具身智能开发实战：从多本体玩家到开发 AgentOS，00后硬件工程师的开源探索》**
- **核心内容**：硬核技术实录，详解四足机器人底层通信、达妙电机驱动协议与大模型 API 跨平台调度实现细节。
- **文章出处**：<a href="https://juejin.cn/post/7480033183636488201" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读掘金实战专栏</a>

---

### 📰 财经门户技术科普与行业发声

---

#### 新浪新闻 / 网易科技 / 世界日报 · 深度引述科普

- **报道背景**：**北京亦庄人形机器人半程马拉松**
- **科普拆解**：
  - **电池与换电工程逻辑**：为什么不能盲目堆大电池包？解释整机重量增加导致电机更大扭矩、发热与耗电恶性循环的物理矛盾，提出将电池控制在整机 10%-15% 的敏捷换电最优解。
  - **机器人“穿鞋”的力学奥秘**：拆解地面接触模型、摩擦系数与反作用力冲击，解释跑鞋如何充当机器人的人工“半月板”保护精密传动齿轮与关节。
- **报道出处**：<a href="https://k.sina.cn/article_1726918143_66eeadff02001tqau.html?from=tech" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读新浪科技科普专文原文</a>

---

### 🎙️ 科技播客与前沿极客社群深度专访

---

#### 1. 科技播客《脑放电波》

- **形式**：线下具身智能体验会 & 录播对话
- **分享主题**：**《具身智能的深水区：从玩家到开发者，我为什么要给机器狗写 SDK？》**
- **核心内容**：分享从多本体玩家到开发 Agent-OS、封装底层运动控制 API 的心路历程。
- **播客收听**：<a href="https://www.xiaoyuzhoufm.com/" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-podcast"></i> 小宇宙播客收听</a>

---

#### 2. WaytoAGI · 大理出海 Hacker House 人物志

- **专访主题**：**《大理 Hacker House 走出的物理 AI 极客：打造具身智能操作系统》**
- **分享重点**：在大理出海 Hacker House 期间专注于具身智能中间件与 Agent 操作系统（AgentOS）的研发历程，致力于让全球开发者像调用 Python 软件库一样轻松驱动底层四足狗与机械臂。
- **人物专栏**：<a href="https://waytoagi.vip/people/person-045" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 查看 WaytoAGI 人物专栏</a>

---

#### 3. 清华科技园 · 线下具身智能开发者闭门沙龙 (Luma)

- **活动主办**：科技播客《脑放电波》× 面壁智能 / OpenBMB 社区 × RTE 开发者社区
- **演讲主题**：**《从玩家到开发者，我为什么要给机器狗写 SDK？》**
- **对谈嘉宾**：张振尧（五只机器狗主人 / 零零后CEO）× 哲伦班长（维他动力联合创始人 / 前理想汽车智驾产品总监）× Nixon（脑放电波主播）
- **活动主页**：<a href="https://luma.com/ysalyuu1" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-calendar-check"></i> 查看 Luma 活动官方页面</a>

---

### 🛰️ 央视系与官方通讯社现场报道 (2025–2026)

> 以下条目依据本人在公开社交平台留存的一手记录（含现场照片、报道截图与主办方确认）逐条整理。凡原文页面未能由本人当场核验到稳定链接者，本页只标注出处媒体与时间，**不做链接臆造**，需要引用原文的记者可通过下方"检索指引"栏目按媒体 + 时间定位。

---

#### 1. 央视新闻 · 华为开发者大会 HDC 2026 现场报道

- **报道对象**：升级版"吹了么"具身理容机械臂在华为开发者大会 (HDC 2026) 展台的现场体验画面
- **发布时间**：2026.06
- **现场记录**：项目入选华为开发者大会展示环节，央视新闻到场拍摄并记录观众排队体验全自动吹头/理容的过程。
- **证据强度**：本人为**公开发文直接点名"感谢央视新闻"**的一手现场记录；截至本页最近更新，未在央视网检索到可长期引用的独立原文页，故**只标注媒体与时间，不虚构标题与链接**。需要核对原始画面的媒体请联系文末邮箱索取现场素材。

---

#### 2. 央视财经《消费主张》· WAIC 2026 现场报道（重点推荐）

- **报道对象**：**00 后开发者张振尧与他现场参展的"吹了么"机械臂**
- **播出时间**：2026.07.20（央视财经《消费主张》栏目）
- **核心内容**：节目在世界人工智能大会现场报道小红书开发者 AI 创新成果，聚焦"吹了么"具身理容机械臂的青年开发者视角；同期本人亦在 WAIC 小红书展台接受多家媒体连线采访。
- **报道出处（权威转载页，已逐字核验）**：<a href="https://economy.gmw.cn/2026-07/27/content_38909792.htm" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 光明网《小红书开发者AI创新成果参展WAIC》</a>
- **补充说明**：央视网栏目原页为动态播放器、无稳定可引用文章页，故此处引用**逐字提及该节目与播出日期**的权威转载报道作为可核证出处。

---

#### 3. 央视财经 (CCTV Finance) · 大湾区大模型社区现场拍摄

- **报道对象**：深圳"模力营"开源硬件公开课现场，央视财经到场拍摄
- **发布时间**：2026.03
- **核心内容**：在深圳"模力营"开源硬件公开课上，作为特邀嘉宾现场拆解 OpenClaw 硬件端从踩坑到量产部署的全流程，课程名额开放后迅速满员，央视财经到场拍摄记录这一线下开发者热潮。
- **出处性质**：本人现场记录确认（央视财经到场拍摄）。

---

#### 4. 中国新闻社 · 成都广播电视台 (四川) · "校园机器人总动员"活动报道

- **报道对象**：**"校园机器人总动员"** 机器人科普与校园展演活动（本人团队提供机器人本体、编舞与现场运控保障）
- **发布时间**：2025.05
- **核心内容**：活动在四川省教育厅指导下开展，中国新闻社与成都广播电视台到场记录，聚焦"机器人教育进课堂"的社会讨论。
- **证据强度**：本人为本人公开发文逐一点名感谢主办方与报道媒体的一手记录；独立原文页未公开检索到，故不虚构标题与链接。

---

#### 5. 新华社上海分社 · 赛事背景报道

- **报道主题**：**2025 国际人形机器人技能大赛（上海张江）现场电稿**
- **发布时间**：2025.05.29
- **核心内容**：新华社电稿以"劳动最光荣"为主题记录该届大赛赛况——汽车贴标、料箱搬运、垃圾清理、商品扫码等真实家务与产线场景成为比拼内容。张振尧作为**清华大学紫荆战队成员**参赛，该队最终取得 1 项赛会纪录 · 3 项冠军 · 4 项亚军。
- **说明**：本条为**赛事本体报道**（非个人专访），用于交代获奖成绩公开可查的媒体背景。

---

### 🔬 科技垂类媒体与深度内容补充 (2025–2026)

---

#### 6. 极客公园 (GeekPark)

- **报道对象**：小红书首届黑客松巅峰赛现场报道，"吹了么"具身理容机械臂作为硬件赛道代表项目被记录
- **发布时间**：2026.04
- **核心内容**：在 200 人同场竞技的巅峰赛决赛现场报道团队 48 小时内完成的模块化七轴机械臂方案，关注其"未来浴室新家电"的产品定义视角。

---

#### 7. 少数派 (SSPAI)

- **报道对象**：从效率工具与硬件视角解读黑客松获奖项目——当大模型接上机械臂末端
- **发布时间**：2026.04
- **核心内容**：从工具链与工程可复用性角度拆解项目实现路径，覆盖视觉大模型选型、快拆结构与自动化流程编排。

---

#### 8. 张江发布 (上海张江科学城官方发布渠道)

- **报道对象**：在张江人工智能创新小镇举办的首届小红书黑客松巅峰赛及硬件赛道获奖项目
- **发布时间**：2026.04
- **核心内容**：区域官方发布渠道对赛事落地张江的报道，涉及青年极客团队在 48 小时内完成软硬件一体交付的过程与区域具身智能生态带动。

---

#### 9. 地瓜机器人 (D-Robotics) 官方报道

- **报道对象**：生态开发者获奖项目——从 RDK 边缘算力到黑客松真机闭环
- **发布时间**：2026.04
- **核心内容**：以 ecosystem 开发者代表身份获官方报道，展示国产边缘算力套件在竞赛级极限开发场景中的实际可用性。

---

#### 10. 镜相工作室 (腾讯新闻) × 腾讯新闻

- **报道对象**：**人形机器人租赁市场**一线调查选题（刊发标题以媒体原文为准）
- **发布时间**：2025.05
- **核心内容**：作为一线二开与租赁供给方接受深度调研采访，公开报价结构、订单闲置率、舞蹈遥控 / 主播 / 搬运等真实用工岗位，以及"展厅订单"与"场景订单"的结构性差异。
- **证据强度**：本人在公开发文中点名"感谢镜相工作室、腾讯新闻"，为该选题的一手参与记录；独立原文页未公开检索到，故不虚构标题与链接。

---

#### 11. 江苏经济报 · 资本泡沫与人形机器人专题采访（已核验原文）

- **报道标题**：**《人形机器人尚未完成"进化"，却已深陷资本旋涡》**（记者 樊骏）
- **发布时间**：2025.05.09
- **核心引述**：零零后（北京）科技有限公司 CEO 张振尧在接受记者采访时坦言，能理解外界对行业泡沫的担心——一线交付与真实场景订单，才是判断热度成色的唯一标准。
- **报道出处（新浪转载页，已逐字核验）**：<a href="https://k.sina.cn/article_3233134660_c0b5b8440200189ci.html" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary mt-1"><i class="fa-solid fa-arrow-up-right-from-square"></i> 阅读江苏经济报专题报道原文</a>

---

#### 12. 新京报 · 贝壳财经

- **报道对象**：新京报 · 贝壳财经一线开发者采访，本人在采访中给出"中国将主导整个机器人市场"的判断
- **发布时间**：2025.11
- **核心内容**：从零部件国产化、整机迭代速度与开发者生态三个维度，阐述对中国具身智能产业链全球竞争力的判断。
- **证据强度**：本人在公开发文中点名"感谢新京报、贝壳财经采访"并复述核心观点；独立原文页未公开检索到，故不虚构标题与链接。

---

#### 13. 「第四波」· 独家专访

- **报道对象**：首届探月计划 · Physical AI 黑客松收官后的独家专访（账号主体与刊发标题以原文为准）
- **发布时间**：2026.07
- **核心内容**：复盘 200 位开发者、50 支战队的封闭开发组织细节、硬件补给与赛制设计，以及赛事之后社群如何持续运营。
- **证据强度**：本人在公开发文中写明"感谢「第四波」的独家专访"；公开检索未定位到稳定的原文页面，故此处不虚构链接。同期可核证的赛事媒体报道见本页"北京日报""海淀融媒"条目。

---

#### 14. 公益与助老助残方向的活动记录

- **活动方向**：养老护理与助残科技场景的工程可行性（外骨骼、智能移位机、大小便护理机器人等）
- **时间**：2026.09
- **说明**：相关观点已被上方"扬子晚报 · 紫牛新闻深度调研"条目原文收录（可直接点击该条链接核验）；本页不重复列示同一篇报道，仅补充说明活动由江苏省、南京市民政部门及相关公益组织共同参与组织。

---

#### 🔎 检索指引（供媒体与研究者定位原文）

| 想要定位的报道                                  | 建议检索方式                                                                                                       |
| :---------------------------------------------- | :----------------------------------------------------------------------------------------------------------------- |
| 央视财经《消费主张》WAIC 报道                   | 已核证转载页见上方第 2 条（光明网，2026-07-27，注明节目 7 月 20 日播出）；央视网栏目页检索「消费主张 WAIC 小红书」 |
| 极客公园 / 少数派 / 张江发布                    | 极客公园站内搜「小红书 黑客松」；少数派搜「黑客松 具身」；「张江发布」微信公众号历史消息 2026.04                   |
| 镜相工作室 · 机器人租赁调查                     | 腾讯新闻 (news.qq.com) 检索「人形机器人 租赁 调查 镜相」                                                           |
| 江苏经济报                                      | 已核证转载页见上方第 11 条（记者 樊骏，2025-05-09）                                                                |
| 新京报贝壳财经 / 极客公园 / 少数派 / 镜相工作室 | 各媒体官网或电子报按对应年月 +「机器人 00后 / 租赁 / 黑客松」检索；本人可另提供采访录音与现场素材                  |
| 第四波 · 探月计划专访                           | 2026.07 探月计划 · Physical AI 黑客松 收官后的专访稿                                                               |

> **需要原始报道 PDF / 截图作为引用依据？** 请通过下方联络通道索取（请注明媒体名称与所需条目）。

---

### 📺 开发者社区与视频内容影响力

<div class="row my-4">
  <div class="col-md-6 mb-4">
    <div class="card h-100 shadow-sm">
      <img src="/legacy/img/portfolio/star-UP-Page.jpg" class="card-img-top img-fluid" alt="B站官方校园星UP认证">
      <div class="card-body">
        <h6 class="font-weight-bold">B站官方“校园星 UP”认证主页</h6>
        <p class="text-muted small">频道「超级无敌麻辣串」，长期专注机器人软硬件设计、单片机、电机驱动与 AI 大模型应用。</p>
      </div>
    </div>
  </div>

  <div class="col-md-6 mb-4">
    <div class="card h-100 shadow-sm">
      <img src="/legacy/img/portfolio/b-phone2.jpg" class="card-img-top img-fluid" alt="B站视频播放破百万">
      <div class="card-body">
        <h6 class="font-weight-bold">原创科技内容播放突破 200 万次</h6>
        <p class="text-muted small">单期硬核拆解与算法演示视频引发开发者广泛讨论，沉淀了高粘性的开发者读者群体。</p>
      </div>
    </div>
  </div>
</div>

---

<div id="press-kit" class="my-5">
  <h3 class="press-kit-title">📦 媒体资料包 (Press Kit)</h3>
  <p class="press-kit-subtitle">欢迎媒体记者、播客制作人、技术会议主办方与合作伙伴直接引用以下标准化介绍资料。</p>

{% assign wechat_qr_path = nil %}
{% for file in site.static_files %}
    {% if file.path == '/assets/img/wechat-qr.png' or file.path == '/assets/img/wechat-qr.jpg' or file.path == '/assets/img/wechat-qr.webp' %}
      {% assign wechat_qr_path = file.path %}
      {% break %}
    {% endif %}
{% endfor %}

  <div class="press-kit-quickbar" role="region" aria-label="快速联络栏">
    <div class="press-kit-quickbar-left">
      <span class="press-kit-wechat-label">
        <i class="fa-brands fa-weixin press-kit-wechat-icon" aria-hidden="true"></i>
        <span>微信：towardsdawn</span>
      </span>
      <button
        type="button"
        class="press-kit-copy-btn press-kit-copy-primary"
        data-copy-text="towardsdawn"
        data-default-label="复制微信号"
        data-copied="false"
        aria-label="复制微信号 towardsdawn"
      >
        <span class="press-kit-btn-label">复制微信号</span>
      </button>
    </div>

    <div class="press-kit-quickbar-right">
      <div class="press-kit-quickbar-links">
        <a href="/assets/img/prof_pic.jpg" target="_blank" rel="noopener noreferrer">高清证件肖像照</a>
        <a href="/assets/img/events/191207-DevFEST.jpg" target="_blank" rel="noopener noreferrer">开发者大会现场照</a>
      </div>
      {% if wechat_qr_path %}
        <div class="press-kit-qr-slot">
          <img src="{{ wechat_qr_path | relative_url }}" alt="张振尧微信二维码" class="press-kit-qr-img" loading="lazy">
        </div>
      {% endif %}
    </div>

  </div>

  <div class="press-kit-bio-section">
    <div class="press-kit-bio-header">
      <h5>一句话简介 (One-Liner)</h5>
      <button
        type="button"
        class="press-kit-copy-btn press-kit-copy-outline"
        data-copy-target="press-bio-one-liner"
        data-default-label="复制简介"
        data-copied="false"
        aria-label="复制一句话简介"
      >
        <i class="fa-regular fa-copy" aria-hidden="true"></i>
        <span class="press-kit-btn-label">复制简介</span>
      </button>
    </div>
    <blockquote id="press-bio-one-liner" class="press-kit-oneliner">
      张振尧，具身智能全栈工程师、NVIDIA 生态机器人技术布道者，2025 NVIDIA Hackathon 年度总决赛冠军，B站科技 UP 主（累计播放量 200 万+），曾获人民网、解放日报、China Daily、腾讯科技等主流媒体深度报道。
    </blockquote>
  </div>

  <div class="press-kit-bio-section">
    <div class="press-kit-bio-header">
      <h5>短版简介 (~100 字)</h5>
      <button
        type="button"
        class="press-kit-copy-btn press-kit-copy-outline"
        data-copy-target="press-bio-short"
        data-default-label="复制简介"
        data-copied="false"
        aria-label="复制短版简介"
      >
        <i class="fa-regular fa-copy" aria-hidden="true"></i>
        <span class="press-kit-btn-label">复制简介</span>
      </button>
    </div>
    <div id="press-bio-short" class="press-kit-bio-box">
      张振尧，全栈具身智能工程师、机器人开发者生态布道者。斩获 2025 NVIDIA Hackathon 年度总决赛冠军、小红书首届黑客松硬件赛道三等奖，并作为清华大学紫荆战队成员在国际人形机器人技能大赛（上海张江）取得 1 项世界纪录 · 3 项冠军 · 4 项亚军。突破单张 RTX 5090 跑通 80 层 VLA 模型真机闭环；研发成果亮相世界人工智能大会 (WAIC)；B站原创科技内容播放超 200 万次。
    </div>
  </div>

  <div class="press-kit-bio-section">
    <div class="press-kit-bio-header">
      <h5>完整版简介 (~300 字)</h5>
      <button
        type="button"
        class="press-kit-copy-btn press-kit-copy-outline"
        data-copy-target="press-bio-full"
        data-default-label="复制简介"
        data-copied="false"
        aria-label="复制完整版简介"
      >
        <i class="fa-regular fa-copy" aria-hidden="true"></i>
        <span class="press-kit-btn-label">复制简介</span>
      </button>
    </div>
    <div id="press-bio-full" class="press-kit-bio-box">
      张振尧（Max），毕业于北京化工大学机械设计制造及其自动化专业，大学期间创立零零后（北京）科技有限公司——全国首家零零后高新技术企业，个人入选中关村 U30 雏鹰人才。现任 Genesis 开源具身 AI 社区中国区产品创新与推广负责人、地瓜机器人开发者代表、探月具身智能社区 CTO。他兼具硬核极客工程力与高影响力技术布道力：曾斩获 2025 NVIDIA Hackathon 年度总决赛冠军、小红书黑客松巅峰赛硬件赛道三等奖，并作为清华大学紫荆战队成员在国际人形机器人技能大赛（上海张江）取得 1 项世界纪录 · 3 项冠军 · 4 项亚军；成功在单张 32GB 显存消费级显卡上跑通 80 层 VLA 模型（WALL-OSS）全链路微调与机械臂真机闭环；项目受邀在 2026 世界人工智能大会（WAIC）展出，并接受人民网、解放日报、China Daily、腾讯科技、钛媒体等权威媒体深度报道与专访。
    </div>
  </div>

  <h5 class="font-weight-bold mt-4">可接受采访与演讲议题</h5>
  <ul>
    <li><strong>消费级硬件极限部署</strong>：没有 8 卡服务器，如何用单卡玩转具身智能 VLA 大模型？</li>
    <li><strong>黑客松敏捷交付方法论</strong>：如何在 48 小时内从零完成软硬件一体具身机器人？</li>
    <li><strong>机器人商业化与租赁现实</strong>：人形机器人与四足狗的落地真实现状与二次开发成本</li>
    <li><strong>机器人工程学科普</strong>：人形机器人运动控制、冲击力学、散热与换电架构设计</li>
    <li><strong>开源生态与开发者网络</strong>：开源物理仿真（Genesis / Isaac）、国产芯片平台与开发者社区运营</li>
  </ul>

  <h5 class="font-weight-bold mt-4">硬事实速查表 (Fact Sheet，可直接引用)</h5>
  <div class="table-responsive">
    <table class="table table-sm table-bordered press-kit-table mb-0">
      <tbody>
        <tr><th scope="row" class="w-25">企业实体</th><td>零零后（北京）科技有限公司，2019 年 4 月创立（大学期间），北京市中关村高新技术企业，认定编号 20202010386401</td></tr>
        <tr><th scope="row">人才认定</th><td>个人入选中关村 U30 雏鹰人才；公司获雏鹰人才企业支持</td></tr>
        <tr><th scope="row">代表作品</th><td>「吹了么」(TRI.ME) 具身浴室理容机械臂 —— 模块化七轴机械臂 + 视觉大模型，48 小时极限开发</td></tr>
        <tr><th scope="row">算力突破</th><td>单张 32GB 显存消费级显卡 (RTX 5090) 跑通 80 层 VLA 模型 (WALL-OSS) 全链路微调与机械臂真机闭环</td></tr>
        <tr><th scope="row">开放数据</th><td>HuggingFace 公开 8199 帧遥操作物理轨迹数据集 (so100_teleoperation_dataset)</td></tr>
        <tr><th scope="row">赛事成绩</th><td>2025 NVIDIA Hackathon 年度总决赛冠军 · 亚马逊开发者峰会现场挑战赛冠军 · 小红书首届黑客松硬件赛道三等奖 · 2025 国际人形机器人技能大赛（清华大学紫荆战队）1 项赛会纪录 · 3 项冠军 · 4 项亚军</td></tr>
        <tr><th scope="row">赛事组织</th><td>中国首届"探月计划 · Physical AI 黑客松"赛事主理人兼决赛评委（北京中关村，200 位开发者 · 50 支战队）；2026 年一年内以参赛者 / 官方讲师 / 决赛评委 / 赞助商四类身份参与 4 场行业级黑客松</td></tr>
        <tr><th scope="row">开源工作</th><td>四足机器人底层驱动 <code>dmcan</code> 与 <code>robodog</code> 等开源项目，已开源并被开发者社区使用</td></tr>
        <tr><th scope="row">现任职务</th><td>Genesis 开源具身 AI 社区中国区产品创新与推广负责人 · 地瓜机器人开发者代表 · 探月具身智能社区 CTO</td></tr>
        <tr><th scope="row">内容影响力</th><td>B 站官方"校园星 UP"认证，原创科技内容累计播放超 200 万次</td></tr>
      </tbody>
    </table>
  </div>

  <h5 class="font-weight-bold mt-4">官方肖像照与联络通道</h5>
  <ul class="mb-0">
    <li><strong>肖像照下载</strong>：<a href="/assets/img/prof_pic.jpg" target="_blank" rel="noopener noreferrer">高清证件肖像照</a> ｜ <a href="/assets/img/events/191207-DevFEST.jpg" target="_blank" rel="noopener noreferrer">开发者大会现场照</a></li>
    <li>
      <strong>微信</strong>：towardsdawn（添加请备注媒体/机构名称）
      <button
        type="button"
        class="press-kit-copy-btn press-kit-copy-outline ml-2"
        data-copy-text="towardsdawn"
        data-default-label="复制微信号"
        data-copied="false"
        aria-label="复制微信号 towardsdawn"
      >
        <i class="fa-regular fa-copy" aria-hidden="true"></i>
        <span class="press-kit-btn-label">复制微信号</span>
      </button>
    </li>
  </ul>

<span id="press-kit-copy-status" class="press-kit-sr-only" aria-live="polite"></span>
</div>

<script>
  (function () {
    const statusEl = document.getElementById("press-kit-copy-status");
    const timers = new WeakMap();

    function fallbackCopyText(text) {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.top = "-9999px";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (e) {
        ok = false;
      }
      document.body.removeChild(textarea);
      return ok;
    }

    function copyText(text) {
      if (window.isSecureContext && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        return navigator.clipboard.writeText(text).then(
          function () {
            return true;
          },
          function () {
            return fallbackCopyText(text);
          }
        );
      }
      return Promise.resolve(fallbackCopyText(text));
    }

    function setCopiedState(btn, copied) {
      const labelEl = btn.querySelector(".press-kit-btn-label");
      const iconEl = btn.querySelector("i");
      const defaultLabel = btn.getAttribute("data-default-label") || "复制";

      if (copied) {
        btn.setAttribute("data-copied", "true");
        if (labelEl) labelEl.textContent = "已复制";
        if (iconEl) {
          iconEl.className = "fa-solid fa-check";
        }
      } else {
        btn.setAttribute("data-copied", "false");
        if (labelEl) labelEl.textContent = defaultLabel;
        if (iconEl) {
          iconEl.className = "fa-regular fa-copy";
        }
      }
    }

    document.querySelectorAll("#press-kit .press-kit-copy-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const directText = btn.getAttribute("data-copy-text");
        const targetId = btn.getAttribute("data-copy-target");
        let text = directText || "";
        if (!text && targetId) {
          const targetEl = document.getElementById(targetId);
          if (targetEl) {
            text = targetEl.textContent.trim();
          }
        }
        if (!text) return;

        copyText(text).then(function (ok) {
          const existingTimer = timers.get(btn);
          if (existingTimer) clearTimeout(existingTimer);

          if (ok) {
            setCopiedState(btn, true);
            if (statusEl) {
              statusEl.textContent = "已复制到剪贴板";
            }
          } else {
            const labelEl = btn.querySelector(".press-kit-btn-label");
            if (labelEl) labelEl.textContent = "请手动复制";
            if (statusEl) {
              statusEl.textContent = "无法自动复制，请手动选择复制";
            }
          }

          const timer = setTimeout(function () {
            setCopiedState(btn, false);
            timers.delete(btn);
          }, 2000);
          timers.set(btn, timer);
        });
      });
    });
  })();
</script>
