import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import Brand from "./src/models/Brand.js";
import Model from "./src/models/Model.js";
import Category from "./src/models/Category.js";
import Product from "./src/models/Product.js";
import HomeSection from "./src/models/HomeSection.js";
import Banner from "./src/models/Banner.js";
import Offer from "./src/models/Offer.js";
import Order from "./src/models/Order.js";
import Cart from "./src/models/Cart.js";
import Review from "./src/models/Review.js";
import Lead from "./src/models/Lead.js";
import FormSubmission from "./src/models/FormSubmission.js";
import Setting from "./src/models/Setting.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, ".env") });

async function seedData() {
  try {
    const uri = process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://localhost:27017/appzeto";
    await mongoose.connect(uri);
    console.log("MongoDB Connected");

    const shouldReset = process.argv.includes("--reset");
    if (shouldReset) {
      await Promise.all([
        Brand.deleteMany({}),
        Model.deleteMany({}),
        Category.deleteMany({}),
        Product.deleteMany({}),
        HomeSection.deleteMany({}),
        Banner.deleteMany({}),
        Offer.deleteMany({}),
        Order.deleteMany({}),
        Cart.deleteMany({}),
        Review.deleteMany({}),
        Lead.deleteMany({}),
        FormSubmission.deleteMany({}),
      ]);
      console.log("Cleared legacy catalog, banner, offer, order, cart, and support collections.");
    }

    let setting = await Setting.findOne();
    if (!setting) {
      setting = await Setting.create({});
      console.log("Created default Settings document");
    }

    if ((await Brand.countDocuments()) === 0) {
      const apple = await Brand.create({ name: "Apple", logo: "https://placehold.co/200x200?text=Apple" });
      const samsung = await Brand.create({ name: "Samsung", logo: "https://placehold.co/200x200?text=Samsung" });
      const xiaomi = await Brand.create({ name: "Xiaomi", logo: "https://placehold.co/200x200?text=Xiaomi" });

      const iphone15 = await Model.create({ name: "iPhone 15", brand: apple._id, released: "2023-09", displaySize: "6.1 inches" });
      const s24 = await Model.create({ name: "Galaxy S24", brand: samsung._id, released: "2024-01", displaySize: "6.2 inches" });
      const redmi13 = await Model.create({ name: "Redmi Note 13", brand: xiaomi._id, released: "2024-01", displaySize: "6.67 inches" });

      apple.models.push(iphone15._id);
      samsung.models.push(s24._id);
      xiaomi.models.push(redmi13._id);
      await Promise.all([apple.save(), samsung.save(), xiaomi.save()]);

      const catScreen = await Category.create({ name: "LCD & Touch Screens", slug: "lcd-touch-screens", showInMobileSpareParts: true, order: 1 });
      const catBattery = await Category.create({ name: "Batteries", slug: "batteries", showInMobileSpareParts: true, order: 2 });
      const catCharger = await Category.create({ name: "Chargers & Cables", slug: "chargers-cables", isAccessory: true, showInAccessories: true, order: 3 });

      await HomeSection.create([
        { title: "Spare Parts Categories", displayType: "categories", categories: [catScreen._id, catBattery._id], order: 1, productsPerRow: 4, filterDeviceType: "Spare Parts" },
        { title: "Accessories", displayType: "categories", categories: [catCharger._id], order: 2, productsPerRow: 4, filterDeviceType: "Accessories" },
      ]);

      await Product.create([
        {
          name: "iPhone 15 OLED Display Assembly",
          slug: "iphone-15-oled-display-assembly",
          code: "WLK-IP15-LCD",
          price: 8999,
          mrp: 11999,
          wholesalePrice: 7999,
          wholesaleMinQty: 5,
          countInStock: 25,
          brand: apple._id,
          model: iphone15._id,
          category: catScreen._id,
          deviceType: ["Spare Parts"],
          status: "Published",
          images: ["https://placehold.co/400x400?text=iPhone+15+Display"],
        },
        {
          name: "Samsung Galaxy S24 Original Replacement Battery",
          slug: "samsung-galaxy-s24-battery",
          code: "WLK-S24-BAT",
          price: 1899,
          mrp: 2499,
          wholesalePrice: 1599,
          wholesaleMinQty: 10,
          countInStock: 40,
          brand: samsung._id,
          model: s24._id,
          category: catBattery._id,
          deviceType: ["Spare Parts"],
          status: "Published",
          images: ["https://placehold.co/400x400?text=Galaxy+S24+Battery"],
        },
        {
          name: "Mobehub 65W GaN Fast Charger",
          slug: "mobehub-65w-gan-fast-charger",
          code: "WLK-GAN-65W",
          price: 1499,
          mrp: 2199,
          wholesalePrice: 1199,
          wholesaleMinQty: 10,
          countInStock: 50,
          category: catCharger._id,
          deviceType: ["Accessories"],
          status: "Published",
          images: ["https://placehold.co/400x400?text=65W+Charger"],
        },
      ]);
      console.log("Seeded sample brands, models, categories, home sections, and products.");
    } else {
      console.log("Brands already exist; pass --reset to clear legacy data and re-seed.");
    }

    process.exit(0);
  } catch (err) {
    console.error("Failed to seed data:", err);
    process.exit(1);
  }
}

seedData();
