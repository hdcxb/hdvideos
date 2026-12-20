// 站点与数据源配置：换域名、增减栏目、调整顺序都改这里

export const SITE = {
  title: '慧灯视频',
  subtitle: '纯净、快速的法音视频备用站',
  // 直链前缀，最终地址 = mediaBaseUrl + '/' + encodePath(item.path)
  mediaBaseUrl: 'https://f.hdcxb.net/jmy/hdjmy',
  // rclone 远端根目录，运行 `pnpm sync` 时扫描这里
  rcloneRemote: 'hdf:/hdcx01/jmy/hdjmy',
  // 视频扩展名白名单
  videoExts: ['.mp4', '.m4v', '.webm', '.mkv'],
  // 是否收录 密法课程/密法视频（目录本身含有灌顶提醒）
  includeMifa: true,
  // 列表页每页条数
  pageSize: 40,
};

/**
 * 顶层分区与分类顺序（参考 fohuifayu.com 导航结构，数据完全由存储目录生成）
 * - sectionKey: 首页和顶栏的一级分组
 * - match(parts): 匹配存储相对路径拆成的段数组
 */
export const TOP_SECTIONS = [
  { key: 'jiangtang', label: '慧灯讲堂', desc: '系统佛法讲座与修学课程' },
  { key: 'wendao', label: '慧灯问道', desc: '分季问答节目' },
  { key: 'chanxiu-qa', label: '禅修问答', desc: '慧灯禅修课各册问答' },
  { key: 'jingcui', label: '观想动画', desc: '修法观想动画短片' },
  { key: 'mifa', label: '密法课程', desc: '需注意听受条件的相关视频' },
];

/**
 * 固定分类映射：保持 URL 简短稳定、顺序贴近旧站导航
 * 未列出的新目录会自动按目录名生成分类并归入对应的分区
 */
export const CATEGORY_PRESETS = [
  // 慧灯讲堂（顺序参考 fohuifayu.com 慧灯讲堂菜单）
  { slug: 'psychology', section: 'jiangtang', dir: '课程视频/佛教心理学', label: '佛教心理学' },
  { slug: 'life-wisdom', section: 'jiangtang', dir: '课程视频/人生智慧', label: '人生智慧' },
  { slug: 'meditation-course', section: 'jiangtang', dir: '课程视频/慧灯禅修课', label: '慧灯禅修课' },
  { slug: 'dharma-view', section: 'jiangtang', dir: '课程视频/佛法见修', label: '佛法见修' },
  { slug: 'sutras', section: 'jiangtang', dir: '课程视频/经典解读', label: '经典解读' },
  { slug: 'precepts', section: 'jiangtang', dir: '课程视频/三乘戒律', label: '三乘戒律' },
  { slug: 'global', section: 'jiangtang', dir: '课程视频/环球系列', label: '环球系列' },
  { slug: 'other-series', section: 'jiangtang', dir: '课程视频/其他系列', label: '其他系列' },

  // 视频精粹（观想动画）
  { slug: 'animation', section: 'jingcui', dir: '课程视频/修法观想动画', label: '修法观想动画' },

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

  // 密法课程
  {
    slug: 'mifa-video',
    section: 'mifa',
    dir: '密法课程/密法视频',
    label: '密法视频',
    notice: '部分课程在目录名中注明需正式灌顶方可听受，请自行留意分组提示。',
  },
];
