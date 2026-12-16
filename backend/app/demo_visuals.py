"""Apply illustrative specs only to unchanged local demo catalog entries."""

from sqlalchemy import select
from sqlalchemy.orm import Session
from .core import settings, engine
from .models import Product, User
from .auth import roles

samples = [
    ("Atlas Laptop", "laptop", "14-inch display | 1.3 kg | 16 GB RAM | 512 GB SSD"),
    ("Mini PC", "mini-pc", "Compact aluminium chassis | 8 cores | 16 GB RAM | USB-C"),
    ("27-inch Monitor", "monitor", "27-inch QHD | 165 Hz | Slim bezel | 4.2 kg"),
    ("USB-C Dock", "dock", "USB-C | HDMI | Gigabit Ethernet | Aluminium"),
    (
        "Wireless Keyboard",
        "keyboard",
        "Wireless gaming | Mechanical switches | RGB backlight | Compact layout",
    ),
    (
        "Travel Mouse",
        "mouse",
        "Bluetooth | USB Bluetooth adapter included | Built-in rechargeable battery | USB-C charging | 72 g | 1600 DPI | Side buttons",
    ),
]

if __name__ == "__main__":
    if (
        settings.app_env != "development"
        or engine.url.host != "127.0.0.1"
        or engine.url.database != "sales_inventory_db"
    ):
        raise SystemExit("Local development only")
    with Session(engine) as db, db.begin():
        admin = db.scalar(
            select(User).filter_by(email="admin@example.org", is_active=True)
        )
        if not admin or "ADMIN" not in roles(db, admin.id):
            raise SystemExit("Demo admin missing")
        for index, (name, key, specs) in enumerate(samples):
            product = db.scalar(
                select(Product)
                .filter_by(sku=f"DEMO-OFFICE-{index}", name=f"Demo · {name}")
                .with_for_update()
            )
            original_mouse = (
                product
                and key == "mouse"
                and product.image_key == key
                and product.specifications
                == "Wireless | 72 g | 1600 DPI | Side buttons"
            )
            if original_mouse or (
                product and product.image_key is None and product.specifications is None
            ):
                product.change(admin.id, image_key=key, specifications=specs)
                print(key)
