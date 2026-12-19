# 好运研究所阶段一

阶段一交付微信小程序测试包骨架和微信云开发云函数。前端使用 Taro React，同时保留 H5 编译能力。云函数默认返回模拟数据，不调用智谱，不接真实支付。

## 环境要求

- Node.js 20 LTS
- npm 10 或更高版本
- 微信开发者工具
- 一个可用的微信小程序测试 AppID
- 一个微信云开发环境

## 本地配置

复制 `.env.example` 为 `.env`，只填写本地配置。

```text
TARO_APP_CLOUD_ENV_ID=你的云开发环境ID
```

`TARO_APP_CLOUD_ENV_ID` 是编译期注入的配置。修改 `.env` 后必须重新运行 `npm run dev:weapp` 或 `npm run build:weapp`，已经生成的 `dist` 不会自动更新。

云函数环境变量在开发者工具的云开发控制台中配置。阶段一可以保持 `MOCK_MODE=1`。智谱模型名预留为 `glm-4-flash` 和 `glm-4.6v-flash`，本阶段不发送模型请求。

## 安装和运行

```bash
npm install
npm run dev:weapp
```

编译微信小程序测试包。

```bash
npm run build:weapp
```

编译 H5 预览。

```bash
npm run dev:h5
```

类型检查和测试命令如下。

```bash
npm run typecheck
npm test
```

## 本地 Node+Fastify 后端骨架

另一份阶段一派活单要求保留本地后端接口骨架。它与微信云函数使用相同的接口形状，阶段一只返回模拟数据。

```bash
npm run dev:server
```

默认监听 `http://127.0.0.1:8787`，健康检查为 `/api/health`。环境变量 `PORT`、`USER_MINUTE_AI_LIMIT`、`USER_DAILY_AI_LIMIT` 和 `GLOBAL_DAILY_AI_LIMIT` 可调整本地限流。正式接入模型时，AI Key 只放服务端或云函数环境变量。

## 导入微信开发者工具

1. 打开微信开发者工具并选择小程序项目。
2. `touristappid` 只用于查看静态页面，不能开通或使用云开发。要测试云函数，必须使用自己注册的小程序 AppID，并在微信公众平台把它绑定到对应云开发环境。
3. 项目目录选择仓库根目录，开发者工具会按 `project.config.json` 读取 `dist` 和 `cloudfunctions`。
4. 开发期间运行 `npm run dev:weapp`，编译完成后在工具中点击编译。
5. 在开发者工具中开通云开发并选择一个环境，把环境 ID 填入 `.env`，同时在云开发控制台配置云函数环境变量。

### 首次建立云数据库集合

在云开发控制台的数据库页面手动创建以下两个集合。集合权限请选择“仅云函数可读写”，不要开放客户端读写。

- `ai_rate_limits`，记录按 openid、分钟、日期和全局范围的调用计数
- `unlock_records`，记录模拟解锁凭证与 openid、函数名、请求 ID 的绑定

如果集合没有先创建，第一次调用限流或解锁函数会因为数据库集合不存在而失败。

## 部署云函数

阶段一包含三个云函数。

- `health` 用于检查云函数环境
- `tarotReading` 返回三牌阵模拟简版和解锁后的模拟详细版
- `palmReading` 接收临时图片文件 ID，返回模拟简版，并在处理后删除临时文件

在微信开发者工具的云开发面板中选择对应函数并部署。首次部署时允许工具安装各函数目录下的 `wx-server-sdk` 依赖。

云函数的调用形状固定为 `action` 字段。

```json
{ "action": "summary", "question": "具体问题", "cards": [] }
```

解锁流程分为两次云函数请求。

1. `summary` 只返回摘要和一段预览，不返回详细内容。
2. `unlock` 由云函数生成模拟解锁记录和一次性凭证。
3. `detail` 携带凭证请求详细内容，云函数验证 `openid`、请求 ID 和凭证后才下发。

`tarotReading` 和 `palmReading` 都按 `openid` 做每分钟和每日计数，并使用云数据库记录全局每日调用上限。默认值可以通过云函数环境变量调整。

## 真机预览流程

1. 在开发者工具中完成编译。
2. 确认云环境 ID 正确，三个云函数都已部署。
3. 点击预览并使用微信扫码。
4. 在真机上依次检查四个 Tab、档案保存与删除、问一事模拟解锁、拍照测图片选择和关系契合度。
5. 反馈写入 `docs/反馈/` 下按日期命名的文件，不修改需求文档。

## 阶段一边界

- 不接真实支付
- 不增加登录页，云函数使用微信云开发提供的 `openid`
- 不接入智谱真实模型
- 不做上架材料
- 手掌图片前端先压缩，云函数处理后删除临时文件
- 前端不保存任何 AI Key，仓库不提交 `.env`、`node_modules` 和 `dist`
