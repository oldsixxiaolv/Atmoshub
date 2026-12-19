import { DocPage } from "@/components/DocPage";

export default function AiContentPage() {
  return (
    <DocPage title="AI 生成内容规则">
      <ol>
        <li>允许使用 AI 辅助，但发布前须自行检查是否正确。</li>
        <li>如果回答主要是 AI 生成的，建议注明，例如「以下内容由 AI 辅助生成，已人工检查」。</li>
        <li>禁止直接粘贴未经检查的大段 AI 内容，尤其是错误代码或编造资料。</li>
        <li>禁止用 AI 批量生成帖子或回复。</li>
        <li>明显的 AI 灌水内容可被隐藏，并提醒作者。</li>
      </ol>
    </DocPage>
  );
}
