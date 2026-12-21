import { VersionEditor } from "../../_components/version-editor";

export default async function ContentVersionPage({
  params,
}: {
  params: Promise<{ versionId: string }>;
}) {
  const { versionId } = await params;
  return <VersionEditor versionId={versionId} />;
}
