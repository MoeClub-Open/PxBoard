# PxBoard Web

React、TypeScript 与 Fluent UI React v9。外观令牌集中在 `src/fluent.ts`。普通表单通过原生表单事件读取具名控件，插件表单由 `ResourceForm` 根据字段定义生成，校验和序列化集中在 `src/components/formValues.ts`。通知和确认框通过 `useFeedback` 调用。

运行 `pnpm dev` 开发，`pnpm test` 使用 Node.js 24 运行插件页面、展示规则、表单序列化和分页测试，`pnpm build` 进行类型检查并生成生产文件。开发接口代理到 `127.0.0.1:8080`。

后台和前台共用 `src/components/Workspace.tsx`。列表、工具栏与选项卡使用 `src/components/ResourceList.tsx`，分页查询统一使用 `useListQuery`。插件声明页面与资源，`src/pluginPages.ts` 筛选可见页面，`src/official/` 提供按插件区分的展示规则和定制控件。详见[架构](../docs/architecture.md)、[插件开发](../docs/plugins.md)和[外观](../docs/appearance.md)。
