import AuthLayout from "../(auth)/layout";

export default function RecoveryAuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuthLayout>{children}</AuthLayout>;
}
