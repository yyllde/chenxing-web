/**
 * ============================================================================
 *  data.js —— 页面内容数据（分类 / 玩法 / 价格 / 规则）
 * ============================================================================
 *  ★ 这个文件是可视化后台生成的：打开 admin.html 改内容 → 第 ⑤ 步保存 data.js
 *    → 用它覆盖本文件即可，不需要手写代码。
 *
 *  字段说明：
 *    id            唯一编号（别重复，分享链接里会用到）
 *    title         分类名 / 玩法名
 *    cover         分类封面图（可留空 => null）
 *    image         玩法小图标（可留空 => null）
 *    contentImage  价目表大图（可留空 => null）
 *    prices        价格盒数组 [{ n: 名称, v: 价格, u: 单位 }]
 *    rule          规则文字；留空则不显示规则块
 * ============================================================================
 */

var ASSETS = 'assets';

var SERVICE_CATEGORIES = [
  {
    id: 'b193a539aad54a1aadf65294bbd9f742',
    title: '辰兴·三角洲端游（1店）',
    subtitle: '基础/趣味玩法',
    items: [
      {
        id: 'e2a76c29dabf4760b9bb426b416e0188',
        title: '基础体验单',
        subtitle: '',
        image: 'assets/images/delta-pc-01-hot-fun.webp',
        contentImage: 'assets/images/detail/content-e2a76c29dabf4760b9bb-d2b418d8.webp',
        prices: [],
        rule: ''
      },
      {
        id: '955db451f862475ba0e17d532fd0a682',
        title: '基础小时陪',
        subtitle: '',
        image: 'assets/images/delta-pc-02-new-hot-fun.webp',
        contentImage: 'assets/images/detail/955db451f862475ba0e17d532fd0a682.webp',
        prices: [],
        rule: ''
      },
      {
        id: '74bb5694459a408d871ebf5bb2a30917',
        title: '新赛季3x3保险',
        subtitle: '',
        image: 'assets/images/delta-pc-03-season-insurance.webp',
        contentImage: 'assets/images/detail/content-74bb5694459a408d871e-7362915f.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-mur4ke6wnizj',
        title: '大王叫我来巡山',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/item-dawang-xunshan.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-mur4l0454k2a',
        title: '辰兴bingo单',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/bingo.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-mur4m0c6ysr2',
        title: '神秘黑洞趣味单',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/item-shenmi-heidong.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-musano7bp6p3',
        title: '铁人三项',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-musano7bp6p3-eedefba3.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-musaonb08own',
        title: '进击的巨人',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-musaonb08own-cdf20bbf.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-musapfjtahwc',
        title: '核电站趣味单',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-musapfjtahwc-233b2017.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-musaq4bjzh25',
        title: '金蛋爱好者',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-musaq4bjzh25-44964013.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-musaqozgg9b1',
        title: '老板！我想下班~',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-musaqozgg9b1-4df837bd.webp',
        prices: [],
        rule: '所有单子打结默认本单没有问题，投诉售后请在单子结束 24 小时内提出。'
      },
      {
        id: 'item-musarno3awg2',
        title: '江湖追杀令',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-musarno3awg2-a3ab9b17.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-musas734ulh4',
        title: '摸红无限续',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-musas734ulh4-b6a5da16.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-musasxxhdeuh',
        title: '欧皇驾到趣味单',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-musasxxhdeuh-188035c9.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-muy0r2imc0kn',
        title: '盲盒趣味单',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-muy0r2imc0kn-abf07d09.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-mw1dgehzd2sn',
        title: '七宗罪任务',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-mw1dgehzd2sn-59d4e98a.webp',
        prices: [],
        rule: '所有单子打结默认本单没有问题，投诉售后请在单子结束 24 小时内提出。'
      },
      {
        id: 'item-mw1dhiuwt3q6',
        title: '千万才是开始',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-mw1dhiuwt3q6-3277536e.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-mw1dkm9ecbk2',
        title: '节节高升',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-mw1dkm9ecbk2-b3be9486.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-mw1dms6cdhdf',
        title: '消灭AW',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-mw1dms6cdhdf-00441ef7.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-mwhi5nvcrx8h',
        title: '基础护航单',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-mwhi5nvcrx8h-85898477.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'item-mxxf0qbsihtf',
        title: '纵横巅峰赛',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-mxxf0qbsihtf-1ea2ab98.webp',
        prices: [],
        rule: ''
      }
    ],
    cover: 'assets/images/cover-b193a539aad54a1aadf652-0ebd82a8.webp'
  },
  {
    id: 'cat-mw1eehi6ym5e',
    title: '辰兴·魔王（2店）',
    subtitle: '',
    cover: 'assets/images/cover-cat-mw1eehi6ym5e-c32fe33b.webp',
    items: [
      {
        id: 'item-mw1eeypk3nh7',
        title: '基础玩法',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-mw1eeypk3nh7-aef48e8e.webp',
        prices: [],
        rule: ''
      }
    ]
  },
  {
    id: '0795399f5593455c95a30a4e93469c65',
    title: '辰兴·预存/活动',
    subtitle: '',
    items: [
      {
        id: '003a0667adc9492cbfc8ce9acbf8af4d',
        title: '单次预存福利',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/item-yucun-fuli.webp',
        prices: [],
        rule: ''
      },
      {
        id: 'bc7c0f66cd55435ab1e8845e4b9a481e',
        title: '累计消费福利',
        subtitle: '',
        image: 'assets/images/deposit-event-01-welfare.png',
        contentImage: 'assets/images/detail/bc7c0f66cd55435ab1e8845e4b9a481e.webp',
        prices: [],
        rule: ''
      }
    ],
    cover: 'assets/images/cover-0795399f5593455c95a30a-3172cb4b.webp'
  },
  {
    id: 'bd7c5ddac3754c9e90388f71495c581f',
    title: '辰兴·礼物单',
    subtitle: '',
    items: [
      {
        id: '820b2b250ea14a6dae055c33e5156033',
        title: '辰兴礼物单',
        subtitle: '',
        image: 'assets/images/gift-01-weekly-star.webp',
        contentImage: 'assets/images/detail/820b2b250ea14a6dae055c33e5156033.webp',
        prices: [],
        rule: ''
      }
    ],
    cover: 'assets/images/cover-bd7c5ddac3754c9e90388f-139dda20.webp'
  },
  {
    id: 'cat-mw1dcfnzdx43',
    title: '辰兴·考核 欢迎打手加入~',
    subtitle: '',
    cover: 'assets/images/cover-cat-mw1dcfnzdx43-69705f08.webp',
    items: [
      {
        id: 'item-mw1de0iuoh5g',
        title: '正常打手考核',
        subtitle: '',
        image: null,
        contentImage: 'assets/images/content-item-mw1de0iuoh5g-bffb77ae.webp',
        prices: [],
        rule: ''
      }
    ]
  }
];
