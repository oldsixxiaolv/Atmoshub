import { DocPage } from "@/components/DocPage";

export default function RulesPage() {
  return (
    <DocPage title="站规">
      <ol>
        <li>尊重他人，不人身攻击，不歧视。</li>
        <li>不发布广告、推广、交易信息。</li>
        <li>不发布违法违规内容。</li>
        <li>提问前先搜索，一个话题只问一个问题，尽量附上错误日志、配置和已尝试的方法。</li>
        <li>分享资料和代码要注明来源与许可。</li>
        <li>不泄露他人隐私。</li>
        <li>使用 AI 辅助时，对自己发布的内容负责，并遵守 AI 生成内容规则。</li>
      </ol>
      <p>违反站规时，管理团队可采取提醒、隐藏内容、禁言或封禁。成员可通过站务反馈或页脚联系方式申诉。</p>
    </DocPage>
  );
}
