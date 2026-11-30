# CakeHub Tagbilaran (Vite + Firebase)

Luxury editorial cake shop website: catalog with filters and search, product pages, shopping bag, checkout, custom cake designer with a rotating 360 degree preview, customer accounts with chat, and an admin dashboard.

## Run in GitHub Codespaces
```
unzip cakehub-vite.zip && cd cakehub-lux
npm install
npm run dev
```
Open port **5173**. Build with `npm run build` (output in `dist/`).

## One-time Firebase setup (project cakehub-86ee9)
1. Authentication > Sign-in method: turn on **Email/Password** and **Google**.
2. Authentication > Settings > Authorized domains: add your Codespaces domain (ends in `app.github.dev`) and your final domain.
3. Firestore Database > Create database.
4. Firestore > Rules: paste `firestore.rules` and **Publish** (it has new rules for products, settings, contact messages and the newsletter).
5. Log in as the owner (patacjustinekeo@gmail.com) with Google, or with a password after verifying the email. The top bar shows **Admin**.
6. Admin > Products > **Load starter products**, then edit names, prices and photos. Admin > Site: set delivery fee, payment methods and your contact details.

## What is where
- Shop: Home, Our Cakes (search, category, price, sort), product pages, Shopping Bag, Checkout, Order confirmation.
- Custom Cakes: layers, shape, size, flavor, filling, frosting, colors, drip or smooth, borders, toppings, cupcakes, message, reference photo, quantity. Live 360 degree preview. Sent as a request (status Received) that you approve in Admin > Orders.
- Account: orders and status tracking, chat with photos, profile.
- Admin: Overview, Orders (status, payment status, approve, cancel), Products, Customers, Site (homepage text, promo banner, business info, delivery fee, payment methods), Chats.
- `js/config.js`: prices and colors of the designer options.

## Things to check
- Product prices are placeholders (only the 2-tier wedding price comes from your poster). Edit them in Admin > Products.
- Photos were cropped from your Facebook screenshots, so they are small. Upload better originals in Admin > Products (they are saved compressed in Firestore, no paid Storage needed). Make sure customers agree to their cakes and names being shown.
- Testimonials are demo text. Replace them with real reviews. Mission and vision text is generic. Privacy and Terms pages are templates to review.
- No online payment is connected. Checkout never says a payment was processed. GCash and bank transfer stay off until you add instructions in Admin > Site.
- Prices in the cart are saved by the browser, so you confirm the final total in chat.

## Speed
No frameworks. Pages load only their own script. Images are lazy loaded with fixed sizes. The 3D preview is a small custom renderer that only redraws while moving, pauses when hidden, and uses lower quality on weaker devices. Blur effects are used only on the navigation, a few panels, and turn off on weak devices.

## Latest update
- Smaller, denser layout with see-through glass panels over a blurred cake photo. Blur turns off automatically on weaker devices.
- Chat is highlighted on the home page (live chat for logged-in customers, a preview with a sign-up button for visitors) and there is a floating "Chat with us" button on every page, with a red dot for new replies.
- Add to Cart, Quick Add, Order this and Send design send visitors to sign up or log in first. The cake designer saves the design and restores it after login.
- The owner account has no cart, no order buttons and cannot place orders (also blocked in `firestore.rules`, so **publish the rules again**).
- Admin shows orders, products and customers as tables. Each order has a status dropdown, a "next step" button, a payment dropdown, approve, cancel and chat buttons.
- Cake designer: 8 side finishes (smooth, short drip, long drip, wavy glaze, ombre fade, two-tone, ruffled texture, sequin shimmer), 5 borders (pearls, ribbon, piped shells, gold trim), 10 toppings plus a number topper, and 9 "Start from a look" presets based on your cake photos.

## Realistic 3D preview (two modes)
- Custom Cakes has a **More realistic 3D: On/Off** button. Strong devices start in 3D, weaker ones start in the simple view, and the choice is remembered.
- The 3D view uses Three.js (`npm install` adds it). It is downloaded only when 3D is turned on, so the other pages stay light. If 3D cannot start, the site falls back to the simple preview.
- Dark glass theme, photo sliders (home gallery, About page, and the home product row and hero photos on phones), and a clear design sheet for the owner under Admin > Orders > Details.

## Latest update
- **Home page:** the quote "Baked with love and design with passion." is now the main headline (Playfair Display italic). Real customer feedback from your Facebook reviews slides across the page. The owner sees **+ Add photos** on Recent Work and can upload or remove photos (saved compressed in Firestore).
- **Owner edits the design options:** log in as the owner and open Custom Cakes. The panel at the top lets you change prices, rename, hide, add or delete sizes, flavors, fillings, frostings, finishes, borders, toppings and colors, plus cupcake and number-topper prices. Customers see changes after you save. The owner cannot place orders.
- **Matching cupcakes** now appear in both the simple and the realistic 3D preview.
- **Notifications:** a bell in the top bar and a Notifications page for customers (order updates, messages) and the owner (new orders, rush orders, cancellations, messages). Read state is saved on each device.
- **Rush orders:** if the chosen date and time slot is less than 24 hours away, the order is marked RUSH, the owner sees a red tag and a **Confirm rush** button, and can also cancel it. Customers can only cancel more than 24 hours before the date (enforced in `firestore.rules`).
- **Publish `firestore.rules` again** (new rules for gallery photos, rush orders and the 24-hour cancel limit).

## Latest update
- **Production calendar (owner only):** Admin > Calendar lists every cake still due, grouped by date and time, soonest first, with Today and Overdue tags and a red stripe for rush orders. Completed and cancelled orders are left out.
- **Customer reviews:** after an order is marked Completed, the customer sees a "Leave a review" button on Account > My orders (star rating + short text, one review per order). Reviews show on the home page alongside your Facebook reviews, newest first.
- **Cupcake add-ons:** "Add matching cupcakes" is now a dropdown the owner fills in under Custom Cakes' owner panel — add as many packs as you like, each with its own name, cupcake count and price. The live preview shows one cupcake beside the cake (not a ring of six) when any paid option is chosen.
- **Cancelled orders are locked:** once an order is Cancelled, by the customer or the owner, its status can no longer be changed (enforced in `firestore.rules` too), and the dropdown is replaced with a plain "Cancelled" badge.
- **Mobile preview fixed:** the live cake preview was stretched on phones; it is now always a true square.
- **Maps:** the home page now ends with a map and directions to the bakery. In Admin > Orders > Details, delivery orders show a map of the customer's address with a directions link.
- **Publish `firestore.rules` again** (reviews collection, and the rule that locks a Cancelled order's status).

## Latest update
- **Admin layout redesigned:** a left sidebar lists Overview, Orders, Calendar, Products, Customers, Site and Chats, each with an icon; the selected page's content fills the right side, with a title and short description at the top. The Orders and Chats links show a count badge when something needs attention. On phones, the sidebar becomes a horizontal scrolling strip at the top. Nothing about how each page works has changed, only where the menu sits.
