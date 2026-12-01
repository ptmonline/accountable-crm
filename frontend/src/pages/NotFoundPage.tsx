import { Link } from "react-router";
import { PageHeader } from "../components/PageHeader";

export function NotFoundPage({ what = "page" }: { what?: string }) {
  return (
    <>
      <PageHeader
        title={`This ${what} doesn't exist`}
        subtitle="It may have been deleted."
      />
      <Link to="/" className="btn btn-primary">
        Go to the dashboard
      </Link>
    </>
  );
}
