# 文档中心

「两地 Love」的全部技术文档。**所有文档以当前代码实现为唯一事实来源**——若发现文档与代码不一致，以代码为准并欢迎提 issue 修正。

## 按角色导航

**我想快速理解这个项目** →
[ARCHITECTURE.md](ARCHITECTURE.md)（架构与数据流）→ [PAGES.md](PAGES.md)（页面功能）

**我要参与开发** →
[DEVELOPMENT.md](DEVELOPMENT.md)（环境/脚本/编码约定）→ [../CONTRIBUTING.md](../CONTRIBUTING.md)（提交规范）

**我要部署上线** →
[DEPLOYMENT.md](DEPLOYMENT.md)（部署全流程）→ [DATABASE_SECURITY_RULES.md](DATABASE_SECURITY_RULES.md)（安全规则清单）

**我遇到了问题** →
[TROUBLESHOOTING.md](TROUBLESHOOTING.md)

## 全部文档

### 设计与架构

| 文档 | 内容 |
|------|------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | 系统架构图、鉴权/读/写数据流、Service 层约定、组件树、技术决策记录 |
| [PAGES.md](PAGES.md) | 20 个页面（5 Tab + 15 子页）的功能、数据源、关键业务流程 |
| [DATABASE.md](DATABASE.md) | 云数据库 22 个集合的字段设计、安全级别与索引建议 |
| [CLOUD_FUNCTIONS.md](CLOUD_FUNCTIONS.md) | 26 个云函数的入参/出参、错误码规范、定时任务、共享模块 |
| [AI_MODULES.md](AI_MODULES.md) | 9 个 AI 云函数的调用链路、Prompt 设计、注入防护与频率限制 |

### 安全

| 文档 | 内容 |
|------|------|
| [SECURITY.md](SECURITY.md) | 安全设计总览：鉴权模型、越权防护、内容安全、AI 安全、隐私合规 |
| [DATABASE_SECURITY_RULES.md](DATABASE_SECURITY_RULES.md) | 每个集合的安全规则配置参考与部署前检查清单 |

### 工程

| 文档 | 内容 |
|------|------|
| [DEVELOPMENT.md](DEVELOPMENT.md) | 开发环境、npm 脚本、编码约定（Service 层/Hooks/design tokens）、常见开发任务 |
| [DEPLOYMENT.md](DEPLOYMENT.md) | 云环境初始化、环境变量、云函数部署、定时触发器、订阅消息模板 |
| [TROUBLESHOOTING.md](TROUBLESHOOTING.md) | 常见问题与排查步骤 |
| [ROADMAP.md](ROADMAP.md) | 已知限制与版本规划 |

### 版本

| 文档 | 内容 |
|------|------|
| [../CHANGELOG.md](../CHANGELOG.md) | 完整版本历史 |
| [../RELEASE.md](../RELEASE.md) | 当前版本发布说明 |

### 归档

| 目录 | 内容 |
|------|------|
| [archive/](archive/) | 开发过程中的历史设计规格、任务拆分、阶段测试报告（不再随代码维护） |
| [assets/screenshots/](assets/screenshots/) | README 引用的界面截图 |
