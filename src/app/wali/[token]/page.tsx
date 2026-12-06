import ParentPortalClient from "@/components/parent/ParentPortalClient";

export const dynamic = "force-dynamic";

export default async function ParentPortalPage({ params }: { params: { token: string } }) {
  const token = params?.token || "";
  return <ParentPortalClient token={token} />;
}

