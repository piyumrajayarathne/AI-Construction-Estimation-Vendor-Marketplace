"""Provision an administrator interactively; run after applying database migrations."""

from getpass import getpass

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.user import User


def main() -> None:
    email = input("Admin email: ").strip().lower()
    full_name = input("Admin full name: ").strip()
    password = getpass("Admin password (minimum 12 characters): ")
    confirmation = getpass("Confirm password: ")
    if not email or not full_name or len(password) < 12 or password != confirmation:
        raise SystemExit("Provide an email, name, matching password, and at least 12 password characters.")

    with SessionLocal() as db:
        if db.scalar(select(User).where(User.email == email)):
            raise SystemExit("That email already exists. No account was changed.")
        db.add(User(email=email, full_name=full_name, hashed_password=hash_password(password),
                    role="admin", is_active=True))
        db.commit()
    print(f"Administrator {email} created.")


if __name__ == "__main__":
    main()
