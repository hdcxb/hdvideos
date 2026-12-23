// 站点与数据源配置：换域名、增减栏目、调整顺序都改这里

export const SITE = {
  title: '慧灯视频',
  subtitle: '纯净、快速的法音视频、有声书与电子书备用站',
  // 直链前缀，最终地址 = (item.mediaBase || mediaBaseUrl) + '/' + encodePath(item.path)
  mediaBaseUrl: 'https://f.hdcxb.net/jmy/hdjmy',
  // 上级直链前缀（本地开发代理 /__media 目标，也是目录数据的基准前缀）
  jmyBaseUrl: 'https://f.hdcxb.net/jmy',
  // 播放器多源线路配置（按 jmy 根前缀替换，字节与时间轴一致）
  mediaSources: [
    { id: 'wasabi', label: 'Wasabi', jmyBaseUrl: 'https://s3.ap-northeast-1.wasabisys.com/hdcx/jmy' },
    { id: 'vp', label: 'vp', jmyBaseUrl: 'https://vp.hdcxb.net/hdcx/jmy' },
    { id: 'f', label: 'f', jmyBaseUrl: 'https://f.hdcxb.net/jmy' },
  ],
  // 电子书完好副本源（hdjmy/电子书有声书 中有 9 本 PDF 损坏或加密异常，jmy/电子书有声书 中 13 本均完好）
  ebookHealthyRemote: 'hdf:/hdcx01/jmy/电子书有声书',
  ebookHealthyBaseUrl: 'https://f.hdcxb.net/jmy/电子书有声书',
  // rclone 远端根目录，运行 `pnpm sync` 时扫描这里
  rcloneRemote: 'hdf:/hdcx01/jmy/hdjmy',
  // 扩展名白名单
  videoExts: ['.mp4', '.m4v', '.webm', '.mkv'],
  audioExts: ['.mp3', '.m4a', '.aac', '.ogg', '.wav'],
  ebookExts: ['.pdf'],
  subtitleExts: ['.srt'],
  // 是否收录 密法课程（目录本身含有灌顶提醒）
  includeMifa: true,
  // 列表页每页条数
  pageSize: 40,
};

/**
 * 顶层分区与分类顺序（参考 fohuifayu.com 导航结构，数据完全由存储目录生成）
 * - sectionKey: 首页和顶栏的一级分组
 */
export const TOP_SECTIONS = [
  { key: 'jiangtang', label: '慧灯讲堂', desc: '系统佛法讲座、修学与密法课程' },
  { key: 'wendao', label: '慧灯问道', desc: '分季问答节目' },
  { key: 'chanxiu-qa', label: '禅修课问答', desc: '慧灯禅修课各册问答' },
  { key: 'downloads', label: '资料下载', desc: '电子书、有声书与观修动画' },
];

/**
 * 固定分类映射：保持 URL 简短稳定、顺序贴近旧站导航
 * 未列出的新目录会自动按目录名生成分类并归入对应的分区
 */
export const CATEGORY_PRESETS = [
  // 慧灯讲堂（顺序参考 fohuifayu.com 慧灯讲堂菜单，含密法课程）
  { slug: 'psychology', section: 'jiangtang', dir: '课程视频/佛教心理学', label: '佛教心理学' },
  { slug: 'life-wisdom', section: 'jiangtang', dir: '课程视频/人生智慧', label: '人生智慧' },
  { slug: 'meditation-course', section: 'jiangtang', dir: '课程视频/慧灯禅修课', label: '慧灯禅修课' },
  { slug: 'dharma-view', section: 'jiangtang', dir: '课程视频/佛法见修', label: '佛法见修' },
  { slug: 'sutras', section: 'jiangtang', dir: '课程视频/经典解读', label: '经典解读' },
  { slug: 'precepts', section: 'jiangtang', dir: '课程视频/三乘戒律', label: '三乘戒律' },
  { slug: 'global', section: 'jiangtang', dir: '课程视频/环球系列', label: '环球系列' },
  { slug: 'other-series', section: 'jiangtang', dir: '课程视频/其他系列', label: '其他系列' },
  {
    slug: 'mifa-video',
    section: 'jiangtang',
    dir: '密法课程/密法视频',
    label: '密法音视频',
    notice: '部分课程在目录名中注明需正式灌顶方可听受，请自行留意分组提示。',
  },
  {
    slug: 'mifa-audiobook',
    section: 'jiangtang',
    dir: '密法课程/密法有声书',
    label: '密法有声书',
    notice: '本栏目有声书均注明了灌顶与听受条件，请确认符合条件后再收听。',
  },

  // 慧灯问道（倒序：第八季在前，贴近旧站）
  { slug: 'wendao-s8', section: 'wendao', dir: '慧灯问道/慧灯问道第八季', label: '第八季' },
  { slug: 'wendao-s7', section: 'wendao', dir: '慧灯问道/慧灯问道第七季', label: '第七季' },
  { slug: 'wendao-s6', section: 'wendao', dir: '慧灯问道/慧灯问道第六季', label: '第六季' },
  { slug: 'wendao-s5', section: 'wendao', dir: '慧灯问道/慧灯问道第五季', label: '第五季' },
  { slug: 'wendao-s4', section: 'wendao', dir: '慧灯问道/慧灯问道第四季', label: '第四季' },
  { slug: 'wendao-s3', section: 'wendao', dir: '慧灯问道/慧灯问道第三季', label: '第三季' },
  { slug: 'wendao-s2', section: 'wendao', dir: '慧灯问道/慧灯问道第二季', label: '第二季' },
  { slug: 'wendao-s1', section: 'wendao', dir: '慧灯问道/慧灯问道第一季', label: '第一季' },
  { slug: 'wendao-special', section: 'wendao', dir: '慧灯问道/慧灯问道特別节目', label: '特别节目' },
  { slug: 'wendao-extra', section: 'wendao', dir: '慧灯问道/慧灯问道特别篇', label: '特别篇' },

  // 禅修问答
  { slug: 'qa-b1', section: 'chanxiu-qa', dir: '禅修问答/第一册', label: '第一册' },
  { slug: 'qa-b2', section: 'chanxiu-qa', dir: '禅修问答/第二册', label: '第二册' },
  { slug: 'qa-b3', section: 'chanxiu-qa', dir: '禅修问答/第三册', label: '第三册' },
  { slug: 'qa-b4', section: 'chanxiu-qa', dir: '禅修问答/第四册', label: '第四册' },

  // 资料下载（电子书、有声书与观修动画）
  { slug: 'ebooks', section: 'downloads', dir: '资料下载/电子书', label: '电子书' },
  { slug: 'audiobooks', section: 'downloads', dir: '资料下载/有声书', label: '有声书' },
  { slug: 'animation', section: 'downloads', dir: '课程视频/修法观想动画', label: '观修动画', flattenSeries: true },
];
