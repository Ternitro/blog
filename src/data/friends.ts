export interface FriendLink {
  name: string
  desc: string
  href: string
  /** 头像图片链接（可选，填了就直接显示图片） */
  avatar?: string
  /** 头像文字（没有头像图时用文字 + 渐变底色） */
  initial: string
  hue: number
}

export interface FriendGroup {
  title: string
  description: string
  items: FriendLink[]
}

/** 友链数据：替换成真实伙伴的站点即可。 */
export const FRIEND_GROUPS: FriendGroup[] = [
  {
    title: '推荐',
    description: '我推荐阅读的站点',
    items: [
      {
        name: '阮一峰的网络日志',
        desc: '科技爱好者周刊',
        href: 'https://www.ruanyifeng.com/blog/index.html',
        avatar: 'https://www.ruanyifeng.com/blog/images/person2_s.jpg',
        initial: '阮',
        hue: 350,
      },
    ],
  },
  {
    title: '双向',
    description: '互相添加了友链的朋友们。',
    items: [
      {
        name: '新朋友',
        desc: '暂时没有人与我交换呢',
        href: 'https://example.com/',
        initial: '友',
        hue: 150,
      },
    ],
  },
]

/** 申请友链时展示的站点信息（右栏代码块的文字） */
export const FRIEND_APPLY_INFO = `name: Ternitro
desc: 一个忧郁的技术人（许愿式开发）。
link: https://blog.iiieta.cn/
avatar: https://blog.iiieta.cn/Avatar.webp
`
