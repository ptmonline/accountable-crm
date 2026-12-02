import { SearchBox } from "../search/SearchBox";
import styles from "./TopBar.module.css";
import { UserMenu } from "./UserMenu";

/** The bar above every page: the search box on the left, the initials and their menu on the right. */
export function TopBar() {
  return (
    <header className={styles.bar}>
      <div className={styles.search}>
        <SearchBox />
      </div>
      <UserMenu />
    </header>
  );
}
