# NowThread 现在线

一天一条竖线，待办按时间挂在线上；现在线随时间下移；做完留在原地打勾变淡，可回看。
公开演示：https://www.nowthread.dpdns.org/（介绍页 /about.html）。许可证 MITNC（见 LICENSE）。

## 功能（MVP 7 项已集成）

1. 今日时间线卡片，按时间升序挂竖线，红色现在线每分钟推进（页面隐藏停表）
2. 快速添加：一句话拆时间与标题（`15:00 交作业`、`下午3点 交作业`），无时间进「未定」区
3. 长按拖动改时间：按住卡片 300ms 后上下拖，吸附 15 分钟，松手重排（触摸+鼠标）
4. 完成打勾留原位变淡，可撤销；点卡片展开提醒设置与删除（删除也可撤销）
5. 本地提醒：不提醒 / 准时 / 提前 5 / 提前 15 分钟
6. 左右滑或点 ‹ › 切换日期，过去只读回看，未来可预排
7. 本地存储（localStorage），无账号无云无广告；右上角导出/导入 JSON 备份

## 怎么跑

```bash
npm install
npm run dev      # 本地开发
npm test         # 单元测试（node --test）
npm run build    # 构建 dist/，任意静态托管即可公开演示
```

## 数据与导出

- 数据只存浏览器 localStorage 键 `timeline-todo:v1`，首次打开带示例数据，删光后不会再出现。
- 「导出」下载全部日期待办的 JSON；「导入」合并导入备份（同 id 不重复），导入可撤销。

## 已知限制（如实）

- **Web 提醒不可靠**：页面关闭后 Web 定时器不触发。原生壳（Capacitor LocalNotifications，代码已接入 `src/lib/notify.js`）走系统闹钟、零常驻；但本机无 JDK/Android SDK，尚未构建 APK、未真机验证。
- iOS 上架需开发者年费，按不花钱原则暂缓，代码路径保留。
- 未定区事项点卡片可「定时间」移入时间线；暂无编辑标题/备注、重复事项、周视图。

## 技术栈

Vite + React + JavaScript 一套代码，后续 Capacitor 包 Android/iOS。规格与取舍见 SPEC.md。
