import { DocPage } from "@/components/DocPage";

export default function PrivacyPage() {
  return (
    <DocPage title="隐私说明">
      <p>本站只收集提供社区功能所必需的信息：登录身份对应的用户名、显示名、邮箱（如有）、发帖内容、点赞、举报和必要的访问记录。</p>
      <p>这些信息用于账号识别、通知、防垃圾和管理审核。本站不收集密码。登录通过 GitHub 或 ORCID 完成。</p>
      <p>成员可以申请更正简介，或要求注销并匿名化个人信息。日志不会记录完整密钥。示例联系方式见页脚。</p>
    </DocPage>
  );
}
