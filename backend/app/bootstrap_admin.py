import argparse
import sys

from app.core.database import SessionLocal
from app.models.all_models import User


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Promote an existing account to an administrator."
    )
    parser.add_argument("email", help="Email address of the account to promote")
    parser.add_argument(
        "--force",
        action="store_true",
        help="add an administrator even if another administrator already exists",
    )
    args = parser.parse_args()

    db = SessionLocal()
    try:
        if not args.force and db.query(User).filter(User.role == "admin").first():
            print("An administrator already exists; no account was changed.", file=sys.stderr)
            return 1

        user = db.query(User).filter(User.email == args.email).first()
        if user is None:
            print(
                f"No account found for {args.email}. Register it first, then rerun this command.",
                file=sys.stderr,
            )
            return 1

        user.role = "admin"
        db.commit()
        print(f"Initial administrator configured for {user.email}.")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
