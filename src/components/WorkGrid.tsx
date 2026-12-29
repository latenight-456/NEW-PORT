import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { WarmVideo } from "./warm";
import { filmFor, openFilm } from "./Films";
import { BuildKey, MARK_D, MARK_VB } from "./ProcessBuild";
import { openContactOverlay } from "./ContactOverlay";
import useBackClose from "./useBackClose";

/* Late Night Studio: "The rest of the work", the endless bento grid that ends every "Watch it get built".
   After a build finishes you scroll into a dark wall of your flyers, websites, systems and brand identities.
   Once it fills the screen it takes over: drag, scroll or swipe in ANY direction and it never runs out (it repeats).
   Hover a tile: it lifts, the picture follows your cursor and its name slides up. Click it: it opens into its case study.
   "Back to the build" (or scrolling the hint) returns you. Esc closes an open case study.
   Self-contained: styles injected below, no packages. Edit only the CONFIG block. */

/* ===================== CONFIG: edit these ===================== */
const EYEBROW = "That's one build.";
const TITLE = "Here's the rest.";
const HINT = "Drag, scroll or swipe any way";
const BACK = "Back to the build";
const LABELS = { client: "Client", role: "My part", year: "Year", type: "Type", brief: "The brief", did: "What I did", result: "The result", visit: "Visit the live site", next: "Next project", talk: "Let's talk", close: "Close", cue: "Case study", film: "Watch the film" };

// One entry per project. img: a picture in public/images. art: "logo" draws your mark instead of a picture.
// Anything left "" (or an empty list) is simply not shown. Don't invent results: leave result "" until you have a real one.
export type Case = {
  title: string;
  kind: "Website" | "System" | "Flyer" | "Brand identity" | "Video" | "Packaging" | "Social media" | "Poster series" | "Book cover";
  build: BuildKey; // which build it belongs to (puts it first after that build)
  year: string;
  client: string;
  role: string;
  img?: string;
  video?: string; // optional short silent loop: plays in the case study instead of img, with img as its poster. Use VIDEO_CDN + a file in public/video (see LaunchVideo for why)
  tall?: boolean; // the picture is a portrait flyer: gives it the taller frame flyers get, whatever the kind
  art?: "logo";
  brief: string;
  did: string[];
  result: string;
  url: string;
  gallery: string[]; // extra pictures for the case study (public/images/...)
};
// Case study loops are served from jsDelivr: phones (iPhones above all) only play video from a host that answers byte-range
// requests, and the AI Studio host does not. @main is safe because a loop's file name is never reused: give a new loop a new name.
const VIDEO_CDN = "https://cdn.jsdelivr.net/gh/latenight-456/NEW-PORT@main/public/video/";
/* the album shows a small copy of each cover (900px wide, jpg (the published site does not serve .webp), in public/images/covers, same file name), so all of
   them can be in before the loading screen lifts. No small copy for a new project? The album shows the big picture. */
export const coverOf = (img: string) => img.replace(/^\/images\/(?:.*\/)?([^/]+)\.\w+$/, "/images/covers/$1.jpg");

export const CASES: Case[] = [
  {
    title: "Benansah Financial Solutions",
    kind: "Website",
    build: "web",
    year: "", // TODO
    client: "Benansah Financial Solutions",
    role: "Design and build", // TODO: check
    img: "/images/website-benansah-v2.png",
    video: VIDEO_CDN + "benansah-loop-lite.mp4",
    brief: "Loans for Ghanaian businesses: a site that explains the offer fast and gets people to apply or call.", // TODO: your words
    did: ["Homepage and loan pages", "Apply-for-loan flow", "Click-to-call and Mobile Money messaging"], // TODO: check
    result: "",
    url: "", // TODO: the live address
    gallery: [
      "/images/benansah-01.jpg",
      "/images/benansah-02.jpg",
    ],
  },
  {
    title: "MerchSales",
    kind: "System",
    build: "system",
    year: "",
    client: "", // TODO
    role: "Design and build",
    img: "/images/system-merchsales-v3.png",
    video: VIDEO_CDN + "merchsales-loop.mp4",
    brief: "A team and sales dashboard for a merchandising business: modern trade, mall and market promoters in one place.", // TODO: your words
    did: ["Team management screens", "Promoter and member counts per team", "Sync and export"], // TODO: check
    result: "",
    url: "",
    gallery: ["/images/merchsales-01-v2.jpg", "/images/merchsales-02-v2.jpg", "/images/merchsales-03-v2.jpg", "/images/merchsales-04.jpg"],
  },
  {
    title: "Aduane Boutique",
    kind: "Website",
    build: "web",
    year: "2026",
    client: "Concept (self-initiated)",
    role: "Design and build",
    img: "/images/website-aduane.jpg",
    video: VIDEO_CDN + "aduane-loop-lite.mp4",
    brief: "A concept for an Osu chop bar serving Ghanaian classics in clay asanka bowls. The goal: make the food look as good as it tastes and get people ordering ahead for pickup.",
    did: ["Hover-to-reveal EAT. DRINK. CHILL. hero", "3D asanka platter you can spin and inspect", "Menu with filters and a pickup bag"],
    result: "",
    url: "https://aduane-boutique.ai.studio",
    gallery: ["/images/aduane-01.jpg", "/images/aduane-02.jpg"],
  },
  {
    title: "Blue Wave Co-working",
    kind: "Website",
    build: "web",
    year: "2026",
    client: "Concept (self-initiated)",
    role: "Design and build",
    img: "/images/website-bluewave.jpg",
    video: VIDEO_CDN + "bluewave-loop-lite.mp4",
    brief: "A concept launch site for a co-working space opening its 2026 cohort. Live cursors sell the community feel, and the page ends in a membership application.",
    did: ["Multiplayer-cursor hero", "Membership tiers and features", "Apply-for-a-seat form"],
    result: "",
    url: "",
    gallery: ["/images/bluewave-01.jpg", "/images/bluewave-02.jpg"],
  },
  {
    title: "AtelierPlan 3D",
    kind: "System",
    build: "system",
    year: "2026",
    client: "Concept (self-initiated)",
    role: "Design and build",
    img: "/images/website-atelierplan.jpg",
    video: VIDEO_CDN + "atelierplan-loop-lite.mp4",
    brief: "A concept product: upload floor plans and blueprints, get a 3D space you can rotate, cut open and furnish, with an AI copilot that suggests layout changes.",
    did: ["Scroll-driven 3D house landing page", "Floor plan import and 3D studio", "Furniture library and AI layout copilot"],
    result: "",
    url: "",
    gallery: ["/images/atelierplan-01.jpg", "/images/atelierplan-02.jpg", "/images/atelierplan-03.jpg"],
  },
  {
    title: "Adinkra Cave",
    kind: "Website",
    build: "web",
    year: "2026",
    client: "", // TODO: client name, or "Concept (self-initiated)"
    role: "Design and build",
    img: "/images/website-adinkra.jpg",
    brief: "A private three-bedroom stay in Kasoa for couples, families and business guests: a site that sells the place at night and gets people booking on WhatsApp.", // TODO: your words
    did: ["Hero with date and guest check", "Stay packages with nightly prices", "Photo tour and WhatsApp booking"],
    result: "",
    url: "",
    gallery: ["/images/adinkra-01.jpg", "/images/adinkra-02.jpg", "/images/adinkra-03.jpg"],
  },
  {
    title: "Elique Advertising",
    kind: "Website",
    build: "web",
    year: "2026",
    client: "", // TODO: "Elique Advertising Ltd", or "Concept (self-initiated)"
    role: "Design and build",
    img: "/images/website-elique.jpg",
    video: VIDEO_CDN + "elique-loop-lite.mp4",
    brief: "An outdoor advertising company with billboards across Accra: a site that shows off its prime locations and gets brands to book a board.", // TODO: your words
    did: ["Full-bleed OWN THE SKYLINE hero", "Billboard inventory by location", "Book-a-board flow"],
    result: "",
    url: "",
    gallery: ["/images/elique-web-01.jpg"],
  },
  {
    title: "CiteCheck",
    kind: "Website",
    build: "web",
    year: "2026",
    client: "", // TODO: client name, or "Concept (self-initiated)"
    role: "Design and build",
    img: "/images/website-citecheck.jpg",
    video: VIDEO_CDN + "citecheck-loop-lite.mp4",
    brief: "A service that gets brands recommended by ChatGPT, Perplexity and Gemini: a loud, poster-style site that explains AI search and books a free check.", // TODO: your words
    did: ["Poster-type hero and stats", "Three-step how-it-works", "Free-check and email sign-up"],
    result: "",
    url: "",
    gallery: ["/images/citecheck-01.jpg", "/images/citecheck-02.jpg", "/images/citecheck-03.jpg"],
  },
  {
    title: "UnflattenAI",
    kind: "Website",
    build: "web",
    year: "2026",
    client: "", // TODO: client name, or leave blank
    role: "Design and build",
    img: "/images/website-unflatten.jpg",
    video: VIDEO_CDN + "unflatten-loop-lite.mp4",
    brief: "A tool that breaks a flat image back into editable prompt layers, so designers can rebuild and remix it.", // TODO: your words
    did: ["Sky-blue hero with layer cards", "Upload-your-image flow", "How-it-works and feature sections"],
    result: "",
    url: "",
    gallery: [],
  },
  {
    title: "Social Command",
    kind: "System",
    build: "system",
    year: "2026",
    client: "", // TODO: client name, or "Concept (self-initiated)"
    role: "Design and build",
    img: "/images/system-socialcommand.jpg",
    brief: "One dashboard for every social account a studio runs: views, engagement, best times to post and a content calendar, across brands.", // TODO: your words
    did: ["Cross-platform analytics dashboard", "Multi-brand workspaces", "Content bank, calendar and AI strategist"],
    result: "",
    url: "",
    gallery: [],
  },
  {
    title: "Tropic like it's hot",
    kind: "Flyer",
    build: "flyer",
    year: "2024",
    client: "", // TODO
    role: "Design",
    img: "/images/flyer-tropic.jpg",
    brief: "A summer party flyer that had to shout from a phone screen and still print clean.",
    did: ["Layout and type", "Photo treatment", "Print and social exports"],
    result: "",
    url: "",
    gallery: [],
  },
  {
    title: "Late night studio",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "My own studio",
    role: "Everything",
    art: "logo",
    brief: "A mark for a studio that works after dark: one line, drawn the way I sketch.",
    did: ["Logo mark", "Colours: ink, paper, signal red", "This website"],
    result: "",
    url: "",
    gallery: [
      "/images/late-01.jpg",
      "/images/late-02.jpg",
      "/images/late-03.jpg",
      "/images/late-04.jpg",
      "/images/late-05.jpg",
      "/images/late-06.jpg",
      "/images/late-07.jpg",
    ],
  },
  {
    title: "Yetoda",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "Yetoda, a delivery company", // TODO: check
    role: "Brand identity",
    img: "/images/yetoda-06.jpg",
    brief: "A delivery company launching its own app needed one mark that works as an app icon, on a rider's bag and on the side of a box.", // TODO: your words
    did: ["Logo mark: a Y drawn as three roads meeting", "Colours, pattern and brand board", "Uniform, delivery bag and packaging", "App screen and promo flyers"],
    result: "",
    url: "",
    gallery: [
      "/images/yetoda-01.jpg",
      "/images/yetoda-02.jpg",
      "/images/yetoda-03.jpg",
      "/images/yetoda-04.jpg",
      "/images/yetoda-05.jpg",
      "/images/yetoda-07.jpg",
      "/images/yetoda-08.jpg",
      "/images/yetoda-09.jpg",
      "/images/yetoda-10.jpg",
      "/images/yetoda-11.jpg",
      "/images/yetoda-12.jpg",
      "/images/yetoda-13.jpg",
      "/images/yetoda-14.jpg",
      "/images/yetoda-15.jpg",
      "/images/yetoda-16.jpg",
      "/images/yetoda-17.jpg",
      "/images/yetoda-18.jpg",
      "/images/yetoda-19.jpg",
      "/images/yetoda-20.jpg",
      "/images/yetoda-21.jpg",
      "/images/yetoda-22.jpg",
      "/images/yetoda-23.jpg",
    ],
  },
  {
    title: "Queenstar Special",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "Queenstar Special", // TODO: check
    role: "Branding and packaging",
    img: "/images/queenstar-01.jpg",
    brief: "A local iced mashed kenkey drink sold in bottles. It needed a label that stands out in a cooler, and flyers that sell it on social.", // TODO: your words
    did: ["Logo", "Bottle labels for 250ml and 500ml", "Product shots", "Order flyers for social"],
    result: "",
    url: "",
    gallery: [
      "/images/queenstar-02.jpg",
      "/images/queenstar-03.jpg",
      "/images/queenstar-04.jpg",
      "/images/queenstar-05.jpg",
      "/images/queenstar-06.jpg",
      "/images/queenstar-12.jpg",
      "/images/queenstar-07.jpg",
      "/images/queenstar-08.jpg",
      "/images/queenstar-09.jpg",
      "/images/queenstar-10.jpg",
      "/images/queenstar-11.jpg",
      "/images/queenstar-13.jpg",
      "/images/queenstar-14.jpg",
      "/images/queenstar-15.jpg",
      "/images/queenstar-16.jpg",
      "/images/queenstar-17.jpg",
      "/images/queenstar-18.jpg",
      "/images/queenstar-19.jpg",
    ],
  },
  {
    title: "21 day design challenge",
    kind: "Brand identity",
    build: "logo",
    year: "2026",
    client: "Self-initiated",
    role: "Everything",
    img: "/images/21day-01.jpg",
    brief: "Ten made-up brands in 21 days, January 2026. A new brief every couple of days, each taken from logo to mockups to a launch post.",
    did: ["10 identities: fintech, architecture, co-working, yoga, coffee, skincare, music, gym and streetwear", "Mockups and launch posts", "Animated logos and promo videos"],
    result: "",
    url: "",
    gallery: [
      "/images/21day-02.jpg",
      "/images/21day-03.jpg",
      "/images/21day-04.jpg",
      "/images/21day-05.jpg",
      "/images/21day-06.jpg",
      "/images/21day-07.jpg",
      "/images/21day-08.jpg",
      "/images/21day-09.jpg",
      "/images/21day-10.jpg",
      "/images/21day-11.jpg",
      "/images/21day-12.jpg",
      "/images/21day-13.jpg",
      "/images/21day-14.jpg",
      "/images/21day-15.jpg",
      "/images/21day-16.jpg",
      "/images/21day-17.jpg",
      "/images/21day-18.jpg",
      "/images/21day-19.jpg",
    ],
  },

  {
    title: "50 day design challenge",
    kind: "Poster series",
    build: "flyer",
    year: "2026",
    client: "Self-initiated",
    role: "",
    img: "/images/50days-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/50days-02.jpg",
      "/images/50days-03.jpg",
      "/images/50days-04.jpg",
      "/images/50days-05.jpg",
      "/images/50days-06.jpg",
      "/images/50days-07.jpg",
      "/images/50days-08.jpg",
      "/images/50days-09.jpg",
    ],
  },
  {
    title: "Kwarteng",
    kind: "Poster series",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/50days-05.jpg",
    brief: "Constructivism, from the 50 day design challenge: two posters of Kwarteng built from red circles, hard diagonals and blocky type.",
    did: [],
    result: "",
    url: "",
    gallery: ["/images/50days-04.jpg"],
  },
  {
    title: "Kwesi Arthur",
    kind: "Poster series",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/50days-03.jpg",
    brief: "Bauhaus, from the 50 day design challenge: a Kwesi Arthur poster built on primary colours, simple shapes and form following function.",
    did: [],
    result: "",
    url: "",
    gallery: [],
  },
  {
    title: "Villagio Vista",
    kind: "Poster series",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/50days-06.jpg",
    brief: "Modernism, from the 50 day design challenge: a poster for the Villagio Vista towers in Accra, in bold type and flat colour blocks.",
    did: [],
    result: "",
    url: "",
    gallery: [],
  },
  {
    title: "Art Deco",
    kind: "Poster series",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/50days-02.jpg",
    brief: "Art Deco, from the 50 day design challenge: two posters in gold, symmetry and ornament.",
    did: [],
    result: "",
    url: "",
    gallery: ["/images/50days-08.jpg"],
  },
  {
    title: "Benjamin Charles",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "",
    role: "",
    img: "/images/benjamin-charles-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/benjamin-charles-02.jpg",
      "/images/benjamin-charles-03.jpg",
      "/images/benjamin-charles-04.jpg",
      "/images/benjamin-charles-05.jpg",
      "/images/benjamin-charles-06.jpg",
      "/images/benjamin-charles-07.jpg",
      "/images/benjamin-charles-08.jpg",
    ],
  },
  {
    title: "Lumena Coatings",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "",
    role: "",
    img: "/images/lumena-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/lumena-02.jpg",
      "/images/lumena-03.jpg",
      "/images/lumena-04.jpg",
      "/images/lumena-05.jpg",
    ],
  },
  {
    title: "BB Arts & Crafts",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "",
    role: "",
    img: "/images/bb-crafts-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/bb-crafts-02.jpg",
      "/images/bb-crafts-03.jpg",
      "/images/bb-crafts-04.jpg",
      "/images/bb-crafts-05.jpg",
      "/images/bb-crafts-06.jpg",
      "/images/bb-crafts-07.jpg",
      "/images/bb-crafts-08.jpg",
      "/images/bb-crafts-09.jpg",
      "/images/bb-crafts-10.jpg",
      "/images/bb-crafts-11.jpg",
    ],
  },
  {
    title: "Beauty Basics Cleaning",
    kind: "Social media",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/bbc-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/bbc-02.jpg",
      "/images/bbc-03.jpg",
      "/images/bbc-04.jpg",
      "/images/bbc-05.jpg",
      "/images/bbc-06.jpg",
      "/images/bbc-07.jpg",
      "/images/bbc-08.jpg",
      "/images/bbc-09.jpg",
      "/images/bbc-10.jpg",
      "/images/bbc-11.jpg",
      "/images/bbc-12.jpg",
      "/images/bbc-13.jpg",
      "/images/bbc-14.jpg",
    ],
  },
  {
    title: "Elique",
    kind: "Brand identity",
    build: "logo",
    year: "2026",
    client: "",
    role: "",
    img: "/images/elique-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/elique-02.jpg",
      "/images/elique-03.jpg",
      "/images/elique-04.jpg",
    ],
  },
  {
    title: "Erman Realty",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "",
    role: "",
    img: "/images/erman-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/erman-02.jpg",
      "/images/erman-03.jpg",
      "/images/erman-04.jpg",
      "/images/erman-05.jpg",
      "/images/erman-06.jpg",
      "/images/erman-07.jpg",
      "/images/erman-08.jpg",
      "/images/erman-09.jpg",
      "/images/erman-10.jpg",
    ],
  },
  {
    title: "Worship Unlimited 2026",
    kind: "Flyer",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/worship-unlimited-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/worship-unlimited-02.jpg",
      "/images/worship-unlimited-03.jpg",
      "/images/worship-unlimited-04.jpg",
      "/images/worship-unlimited-05.jpg",
      "/images/worship-unlimited-06.jpg",
      "/images/worship-unlimited-07.jpg",
    ],
  },
  {
    title: "Hustle Accra",
    kind: "Poster series",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/hustle-accra-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/hustle-accra-02.jpg",
      "/images/hustle-accra-03.jpg",
      "/images/hustle-accra-04.jpg",
      "/images/hustle-accra-05.jpg",
      "/images/hustle-accra-06.jpg",
      "/images/hustle-accra-07.jpg",
      "/images/hustle-accra-08.jpg",
      "/images/hustle-accra-09.jpg",
      "/images/hustle-accra-10.jpg",
      "/images/hustle-accra-11.jpg",
      "/images/hustle-accra-12.jpg",
      "/images/hustle-accra-13.jpg",
      "/images/hustle-accra-14.jpg",
    ],
  },
  {
    title: "Mirepa Capital",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "",
    role: "",
    img: "/images/mirepa-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/mirepa-02.jpg",
      "/images/mirepa-03.jpg",
      "/images/mirepa-04.jpg",
      "/images/mirepa-05.jpg",
      "/images/mirepa-06.jpg",
      "/images/mirepa-07.jpg",
    ],
  },
  {
    title: "Rectangle",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "",
    role: "",
    img: "/images/rectangle-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/rectangle-02.jpg",
      "/images/rectangle-03.jpg",
      "/images/rectangle-04.jpg",
      "/images/rectangle-05.jpg",
      "/images/rectangle-06.jpg",
      "/images/rectangle-07.jpg",
      "/images/rectangle-08.jpg",
    ],
  },
  {
    title: "Trust Shipping",
    kind: "Flyer",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/trust-shipping-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/trust-shipping-02.jpg",
      "/images/trust-shipping-03.jpg",
      "/images/trust-shipping-04.jpg",
      "/images/trust-shipping-05.jpg",
    ],
  },
  {
    title: "Welle's Cold Store",
    kind: "Flyer",
    build: "flyer",
    year: "2025",
    client: "",
    role: "",
    img: "/images/welles-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/welles-02.jpg",
      "/images/welles-03.jpg",
      "/images/welles-04.jpg",
      "/images/welles-05.jpg",
      "/images/welles-06.jpg",
      "/images/welles-07.jpg",
      "/images/welles-08.jpg",
      "/images/welles-09.jpg",
    ],
  },
  {
    title: "Yaw Money Cash",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "",
    role: "",
    img: "/images/ymc-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/ymc-02.jpg",
      "/images/ymc-03.jpg",
      "/images/ymc-04.jpg",
      "/images/ymc-05.jpg",
      "/images/ymc-06.jpg",
      "/images/ymc-07.jpg",
      "/images/ymc-08.jpg",
      "/images/ymc-09.jpg",
      "/images/ymc-10.jpg",
      "/images/ymc-11.jpg",
      "/images/ymc-12.jpg",
      "/images/ymc-13.jpg",
      "/images/ymc-14.jpg",
      "/images/ymc-15.jpg",
      "/images/ymc-16.jpg",
      "/images/ymc-17.jpg",
    ],
  },
  {
    title: "Blackbison Photography",
    kind: "Flyer",
    build: "flyer",
    year: "2025",
    client: "",
    role: "",
    img: "/images/blackbison-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/blackbison-02.jpg",
      "/images/blackbison-03.jpg",
      "/images/blackbison-04.jpg",
      "/images/blackbison-05.jpg",
      "/images/blackbison-06.jpg",
    ],
  },
  {
    title: "Delicious Catering",
    kind: "Flyer",
    build: "flyer",
    year: "2025",
    client: "",
    role: "",
    img: "/images/catering-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/catering-02.jpg",
      "/images/catering-03.jpg",
      "/images/catering-04.jpg",
    ],
  },
  {
    title: "Tabitha Ghana",
    kind: "Flyer",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/tabitha-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/tabitha-02.jpg",
      "/images/tabitha-03.jpg",
      "/images/tabitha-04.jpg",
      "/images/tabitha-05.jpg",
      "/images/tabitha-06.jpg",
      "/images/tabitha-07.jpg",
      "/images/tabitha-08.jpg",
      "/images/tabitha-09.jpg",
      "/images/tabitha-10.jpg",
    ],
  },
  {
    title: "DIY movie poster in 8 steps",
    kind: "Social media",
    build: "flyer",
    year: "2025",
    client: "Self-initiated",
    role: "",
    img: "/images/movie-poster-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/movie-poster-02.jpg",
      "/images/movie-poster-03.jpg",
      "/images/movie-poster-04.jpg",
      "/images/movie-poster-05.jpg",
      "/images/movie-poster-06.jpg",
      "/images/movie-poster-07.jpg",
      "/images/movie-poster-08.jpg",
      "/images/movie-poster-09.jpg",
    ],
  },
  {
    title: "Asutuare Poultry Farms",
    kind: "Brand identity",
    tall: true,
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/asutuare-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/asutuare-02.jpg",
      "/images/asutuare-03.jpg",
      "/images/asutuare-04.jpg",
      "/images/asutuare-05.jpg",
      "/images/asutuare-06.jpg",
      "/images/asutuare-07.jpg",
    ],
  },
  {
    title: "Bispa Ventures",
    kind: "Flyer",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/bispa-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/bispa-02.jpg",
      "/images/bispa-03.jpg",
      "/images/bispa-04.jpg",
      "/images/bispa-05.jpg",
      "/images/bispa-06.jpg",
    ],
  },
  {
    title: "Black on Black Holdings",
    kind: "Brand identity",
    build: "logo",
    year: "2026",
    client: "",
    role: "",
    img: "/images/black-on-black-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/black-on-black-02.jpg",
      "/images/black-on-black-03.jpg",
      "/images/black-on-black-04.jpg",
      "/images/black-on-black-05.jpg",
      "/images/black-on-black-06.jpg",
    ],
  },
  {
    title: "Boisson Rouge",
    kind: "Packaging",
    build: "logo",
    year: "2025",
    client: "",
    role: "",
    img: "/images/boisson-rouge-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/boisson-rouge-02.jpg",
      "/images/boisson-rouge-03.jpg",
      "/images/boisson-rouge-04.jpg",
      "/images/boisson-rouge-05.jpg",
      "/images/boisson-rouge-06.jpg",
      "/images/boisson-rouge-07.jpg",
      "/images/boisson-rouge-08.jpg",
      "/images/boisson-rouge-09.jpg",
      "/images/boisson-rouge-10.jpg",
      "/images/boisson-rouge-11.jpg",
      "/images/boisson-rouge-12.jpg",
      "/images/boisson-rouge-13.jpg",
      "/images/boisson-rouge-14.jpg",
      "/images/boisson-rouge-15.jpg",
      "/images/boisson-rouge-16.jpg",
    ],
  },
  {
    title: "Cee's Cleaning Services",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "",
    role: "",
    img: "/images/cees-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/cees-02.jpg",
      "/images/cees-03.jpg",
      "/images/cees-04.jpg",
      "/images/cees-05.jpg",
      "/images/cees-06.jpg",
      "/images/cees-07.jpg",
      "/images/cees-08.jpg",
      "/images/cees-09.jpg",
      "/images/cees-10.jpg",
      "/images/cees-11.jpg",
      "/images/cees-12.jpg",
      "/images/cees-13.jpg",
      "/images/cees-14.jpg",
      "/images/cees-15.jpg",
      "/images/cees-16.jpg",
    ],
  },
  {
    title: "Church of Christ Dzorwulu",
    kind: "Flyer",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/coc-dzorwulu-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/coc-dzorwulu-02.jpg",
      "/images/coc-dzorwulu-03.jpg",
      "/images/coc-dzorwulu-04.jpg",
      "/images/coc-dzorwulu-05.jpg",
      "/images/coc-dzorwulu-06.jpg",
      "/images/coc-dzorwulu-07.jpg",
      "/images/coc-dzorwulu-08.jpg",
      "/images/coc-dzorwulu-09.jpg",
      "/images/coc-dzorwulu-10.jpg",
      "/images/coc-dzorwulu-11.jpg",
      "/images/coc-dzorwulu-12.jpg",
      "/images/coc-dzorwulu-13.jpg",
      "/images/coc-dzorwulu-14.jpg",
      "/images/coc-dzorwulu-15.jpg",
      "/images/coc-dzorwulu-16.jpg",
      "/images/coc-dzorwulu-17.jpg",
      "/images/coc-dzorwulu-18.jpg",
      "/images/coc-dzorwulu-19.jpg",
      "/images/coc-dzorwulu-20.jpg",
      "/images/coc-dzorwulu-21.jpg",
    ],
  },
  {
    title: "4 Fields Discipleship",
    kind: "Poster series",
    build: "flyer",
    year: "2022–2026",
    client: "Gospel Chariot Missions & Gospel Share Missions",
    role: "Design",
    img: "/images/fourfields-01.jpg",
    brief: "A discipleship training movement that runs workshops and retreats across Ghana and West Africa needed one visual language for its teaching: a gospel diagram trainers could teach from, and flyers for every workshop, retreat and retraining.",
    did: [
      "Drew Jesus' Story in Three Circles, the diagram trainers teach from, then redrew it in 2026",
      "Made the diagram in English, Ewe and French",
      "Built a workshop flyer template reused across the 2022 sessions (Sogakofe, Dzorwulu, Abeka North, Adjamesu, Accra)",
      "Designed the session boards (Gather, Grow, Go), the 4 Fields icon and the church health circle",
      "Flyers for the Côte d'Ivoire training, the 2025 leadership and retraining sessions and the 2026 retreat",
    ],
    result: "",
    url: "",
    gallery: ["/images/fourfields-02.jpg", "/images/fourfields-03.jpg", "/images/fourfields-08.jpg", "/images/fourfields-04.jpg", "/images/fourfields-05.jpg", "/images/fourfields-06.jpg", "/images/fourfields-07.jpg", "/images/fourfields-09.jpg", "/images/fourfields-10.jpg", "/images/fourfields-11.jpg", "/images/fourfields-12.jpg", "/images/fourfields-13.jpg", "/images/fourfields-14.jpg"],
  },
  {
    title: "Creamello",
    kind: "Brand identity",
    build: "logo",
    year: "2026",
    client: "",
    role: "",
    img: "/images/creamello-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/creamello-02.jpg",
      "/images/creamello-03.jpg",
      "/images/creamello-04.jpg",
      "/images/creamello-05.jpg",
      "/images/creamello-06.jpg",
    ],
  },
  {
    title: "Accra Clothes Bank",
    kind: "Flyer",
    build: "flyer",
    year: "2025",
    client: "",
    role: "",
    img: "/images/clothes-bank-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/clothes-bank-02.jpg",
      "/images/clothes-bank-03.jpg",
      "/images/clothes-bank-04.jpg",
      "/images/clothes-bank-05.jpg",
      "/images/clothes-bank-06.jpg",
    ],
  },
  {
    title: "When My Earthly Tent Is Broken",
    kind: "Book cover",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/earthly-tent-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/earthly-tent-02.jpg",
      "/images/earthly-tent-03.jpg",
      "/images/earthly-tent-04.jpg",
      "/images/earthly-tent-05.jpg",
      "/images/earthly-tent-06.jpg",
      "/images/earthly-tent-07.jpg",
    ],
  },
  {
    title: "Muze single covers",
    kind: "Social media",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/muze-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/muze-02.jpg",
      "/images/muze-03.jpg",
      "/images/muze-04.jpg",
    ],
  },
  {
    title: "Nexora Consulting",
    kind: "Brand identity",
    build: "logo",
    year: "2026",
    client: "",
    role: "",
    img: "/images/nexora-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/nexora-02.jpg",
      "/images/nexora-03.jpg",
    ],
  },
  {
    title: "Oppokess Prestige Enterprise",
    kind: "Brand identity",
    build: "logo",
    year: "2026",
    client: "",
    role: "",
    img: "/images/oppokess-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/oppokess-02.jpg",
      "/images/oppokess-03.jpg",
      "/images/oppokess-04.jpg",
    ],
  },
  {
    title: "Queen Mwinkum",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "",
    role: "",
    img: "/images/queen-mwinkum-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/queen-mwinkum-02.jpg",
      "/images/queen-mwinkum-03.jpg",
      "/images/queen-mwinkum-04.jpg",
      "/images/queen-mwinkum-05.jpg",
      "/images/queen-mwinkum-06.jpg",
      "/images/queen-mwinkum-07.jpg",
    ],
  },
  {
    title: "Tema Secondary School",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "",
    role: "",
    img: "/images/temasco-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/temasco-02.jpg",
      "/images/temasco-03.jpg",
      "/images/temasco-04.jpg",
    ],
  },
  {
    title: "Cuettie",
    kind: "Packaging",
    build: "logo",
    year: "2026",
    client: "",
    role: "",
    img: "/images/cuettie-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/cuettie-02.jpg",
      "/images/cuettie-03.jpg",
      "/images/cuettie-04.jpg",
      "/images/cuettie-05.jpg",
      "/images/cuettie-06.jpg",
    ],
  },
  {
    title: "Birthday designs",
    kind: "Social media",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/birthdays-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/birthdays-02.jpg",
      "/images/birthdays-03.jpg",
      "/images/birthdays-04.jpg",
      "/images/birthdays-05.jpg",
      "/images/birthdays-06.jpg",
      "/images/birthdays-07.jpg",
      "/images/birthdays-08.jpg",
      "/images/birthdays-09.jpg",
      "/images/birthdays-10.jpg",
      "/images/birthdays-11.jpg",
      "/images/birthdays-12.jpg",
      "/images/birthdays-13.jpg",
      "/images/birthdays-14.jpg",
      "/images/birthdays-15.jpg",
      "/images/birthdays-16.jpg",
      "/images/birthdays-17.jpg",
      "/images/birthdays-18.jpg",
      "/images/birthdays-19.jpg",
    ],
  },
  {
    title: "AI product brands",
    kind: "Brand identity",
    build: "logo",
    year: "2026",
    client: "",
    role: "",
    img: "/images/ai-brands-01.jpg",
    brief: "Names, marks and launch visuals for a set of AI tools: TypeMimic, AI Mockup Studio, AI Photoshoot, Blue Wave and Pure Skin Lab.",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/ai-brands-02.jpg",
      "/images/ai-brands-03.jpg",
      "/images/ai-brands-04.jpg",
      "/images/ai-brands-05.jpg",
      "/images/ai-brands-06.jpg",
      "/images/ai-brands-07.jpg",
      "/images/ai-brands-08.jpg",
      "/images/ai-brands-09.jpg",
    ],
  },
  {
    title: "Juli's Closet",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "",
    role: "",
    img: "/images/juli-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/juli-02.jpg",
    ],
  },
  {
    title: "Madam Shoe",
    kind: "Brand identity",
    build: "logo",
    year: "2025",
    client: "",
    role: "",
    img: "/images/madam-shoe-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/madam-shoe-02.jpg",
      "/images/madam-shoe-03.jpg",
    ],
  },
  {
    title: "Church of Christ North Abeka",
    kind: "Flyer",
    build: "flyer",
    year: "2025",
    client: "",
    role: "",
    img: "/images/north-abeka-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/north-abeka-02.jpg",
      "/images/north-abeka-03.jpg",
    ],
  },
  {
    title: "Spiritual Leadership seminar",
    kind: "Flyer",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/leadership-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [],
  },
  {
    title: "Honouring Pastor & Lady Otu Acquah",
    kind: "Flyer",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/pastor-honour-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [],
  },
  {
    title: "Class of 2006, 40th anniversary",
    kind: "Flyer",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/class-2006-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/class-2006-02.jpg",
    ],
  },
  {
    title: "Gone too soon",
    kind: "Flyer",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/memorial-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/memorial-02.jpg",
      "/images/memorial-03.jpg",
    ],
  },
  {
    title: "FMCG team building",
    kind: "Flyer",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/fmcg-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [],
  },
  {
    title: "Studio flyers",
    kind: "Flyer",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/late-flyers-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/late-flyers-02.jpg",
    ],
  },
  {
    title: "Constitution Day",
    kind: "Social media",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/holiday-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [],
  },
  {
    title: "Matchday poster",
    kind: "Social media",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/matchday-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [],
  },
  {
    title: "Latenight bot posts",
    kind: "Social media",
    build: "flyer",
    year: "2026",
    client: "",
    role: "",
    img: "/images/latenight-bot-01.jpg",
    brief: "Posts for my own page: who I am, what I design, and AI-made product flyers.",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/latenight-bot-02.jpg",
      "/images/latenight-bot-03.jpg",
      "/images/latenight-bot-04.jpg",
      "/images/latenight-bot-05.jpg",
    ],
  },
  {
    title: "Victory Foods",
    kind: "Packaging",
    build: "logo",
    year: "2026",
    client: "",
    role: "",
    img: "/images/victory-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/victory-02.jpg",
      "/images/victory-03.jpg",
      "/images/victory-04.jpg",
      "/images/victory-05.jpg",
      "/images/victory-06.jpg",
      "/images/victory-07.jpg",
    ],
  },
  {
    title: "Kleesoft & Softcare",
    kind: "Social media",
    build: "flyer",
    year: "2025",
    client: "",
    role: "",
    img: "/images/kleesoft-01.jpg",
    brief: "Van livery, a product catalogue and seasonal posts for Kleesoft detergent and Softcare diapers. The packs themselves are the maker's design.",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/kleesoft-02.jpg",
      "/images/kleesoft-03.jpg",
      "/images/kleesoft-04.jpg",
      "/images/kleesoft-05.jpg",
      "/images/kleesoft-06.jpg",
      "/images/kleesoft-07.jpg",
    ],
  },
  {
    title: "Order Your Meat",
    kind: "Brand identity",
    build: "logo",
    year: "2024",
    client: "",
    role: "",
    img: "/images/oym-01.jpg",
    brief: "Logo, business card and launch flyers for a meat delivery service: the best cuts, right at your doorstep.",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/oym-02.jpg",
      "/images/oym-03.jpg",
      "/images/oym-04.jpg",
      "/images/oym-05.jpg",
      "/images/oym-06.jpg",
      "/images/oym-07.jpg",
    ],
  },
  {
    title: "Live Well",
    kind: "Packaging",
    build: "logo",
    year: "2023",
    client: "",
    role: "",
    img: "/images/livewell-01.jpg",
    brief: "Labels, product shots and posts for Live Well's cereal and grain mixes. Eat well, live well.",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/livewell-02.jpg",
      "/images/livewell-03.jpg",
      "/images/livewell-04.jpg",
      "/images/livewell-05.jpg",
      "/images/livewell-06.jpg",
      "/images/livewell-07.jpg",
    ],
  },
  {
    title: "Makanam Creations",
    kind: "Brand identity",
    build: "logo",
    year: "2024",
    client: "",
    role: "",
    img: "/images/makanam-01.jpg",
    brief: "Logo, business card and letterhead for a furniture spraying and painting company.",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/makanam-02.jpg",
      "/images/makanam-03.jpg",
    ],
  },
  {
    title: "Homebase Security",
    kind: "Brand identity",
    build: "logo",
    year: "2024",
    client: "",
    role: "",
    img: "/images/homebase-01.jpg",
    brief: "Logo, business cards, envelope and flyers for a CCTV and electric fencing installer.",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/homebase-02.jpg",
      "/images/homebase-03.jpg",
      "/images/homebase-04.jpg",
      "/images/homebase-05.jpg",
    ],
  },
  {
    title: "A Leader After God's Own Heart",
    kind: "Flyer",
    build: "flyer",
    year: "2025",
    client: "",
    role: "",
    img: "/images/leader-heart-01.jpg",
    brief: "",
    did: [],
    result: "",
    url: "",
    gallery: [
      "/images/leader-heart-02.jpg",
    ],
  },
];
/* =============================================================== */

// The bento pattern: 6 columns x 4 rows that tile forever. [case index, col, row, colSpan, rowSpan, crop x%, crop y%, zoom, logo colourway]
// Every other copy swaps pictures around so the repeat is harder to spot.
type Slot = [number, number, number, number, number, number, number, number, number];
const PATTERN: Slot[][] = [
  [
    [0, 0, 0, 3, 2, 50, 30, 1, 0],
    [4, 3, 0, 2, 2, 50, 30, 1, 0],
    [3, 5, 0, 1, 1, 0, 0, 1, 0],
    [6, 5, 1, 1, 2, 50, 40, 1, 0],
    [1, 0, 2, 2, 2, 50, 40, 1, 0],
    [5, 2, 2, 2, 2, 50, 50, 1, 0],
    [2, 4, 2, 1, 2, 50, 35, 1, 0],
    [3, 5, 3, 1, 1, 0, 0, 1, 1],
  ],
  [
    [6, 0, 0, 3, 2, 50, 30, 1, 0],
    [2, 3, 0, 2, 3, 50, 20, 1.6, 0],
    [3, 5, 0, 1, 1, 0, 0, 1, 1],
    [3, 5, 1, 1, 1, 0, 0, 1, 2],
    [5, 0, 2, 2, 2, 50, 50, 1, 0],
    [4, 2, 2, 1, 2, 50, 40, 1, 0],
    [0, 3, 3, 2, 1, 15, 30, 2.2, 0],
    [1, 5, 2, 1, 2, 50, 40, 1, 0],
  ],
];
const COLS = 6, ROWS = 4;
const LOGO_COLS: [string, string][] = [["#28272a", "#ed1d04"], ["#ed1d04", "#f3efe9"], ["#f3efe9", "#28272a"]];

export function Pic({ c, crop = [50, 50, 1], way = 0, eager = false }: { c: Case; crop?: [number, number, number]; way?: number; eager?: boolean }) {
  if (c.art === "logo") {
    const [bg, fg] = LOGO_COLS[way % 3];
    return (
      <span className="lns-wg__art" style={{ background: bg }}>
        <svg viewBox={MARK_VB} aria-hidden="true">
          <path d={MARK_D} fill={fg} />
        </svg>
      </span>
    );
  }
  const [x, y, z] = crop;
  return (
    <img
      src={c.img}
      alt=""
      draggable={false}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      style={{ objectPosition: `${x}% ${y}%`, ["--z" as string]: z, transformOrigin: `${x}% ${y}%` } as React.CSSProperties}
    />
  );
}

// the nearest ancestor that scrolls (the full-screen build layer), or the page
const scroller = (el: HTMLElement | null): HTMLElement | null => {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
};

export default function WorkGrid({ from, onCta }: { from?: BuildKey; onCta?: () => void } = {}) {
  const sec = useRef<HTMLElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const copies = useRef<(HTMLDivElement | null)[]>([]);
  const [dims, setDims] = useState({ u: 170, g: 14, nx: 3, ny: 3 });
  const [base, setBase] = useState({ cx: 0, cy: 0 }); // which copy is top-left (for the alternating pattern)
  const [open, setOpen] = useState<{ i: number; from: DOMRect | null } | null>(null);
  useBackClose(!!open, () => setOpen(null)); // phone Back closes the case study, not the site
  const [active, setActive] = useState(false);
  const pan = useRef({ x: 0, y: 0, vx: 0, vy: 0 });

  // size of a grid unit, and how many pattern copies cover the screen
  useLayoutEffect(() => {
    const fit = () => {
      const W = innerWidth, H = innerHeight;
      const u = W < 720 ? 104 : Math.round(Math.max(140, Math.min(200, W / 8.2)));
      const g = W < 720 ? 10 : 14;
      const PW = COLS * (u + g), PH = ROWS * (u + g);
      setDims({ u, g, nx: Math.ceil(W / PW) + 1, ny: Math.ceil(H / PH) + 1 });
    };
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);

  // start with the project from the build you just watched in the middle of the screen
  useEffect(() => {
    const ci = Math.max(0, CASES.findIndex((c) => c.build === from));
    const s = PATTERN[0].find((t) => t[0] === ci) || PATTERN[0][0];
    const { u, g } = dims;
    pan.current.x = -(s[1] * (u + g) + (s[3] * (u + g)) / 2) + innerWidth / 2 + 3 * COLS * (u + g);
    pan.current.y = -(s[2] * (u + g) + (s[4] * (u + g)) / 2) + innerHeight / 2 + 3 * ROWS * (u + g);
  }, [from, dims.u]);

  // the loop: inertia, wrapping the copies, the cursor pill
  useEffect(() => {
    const el = sec.current!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { u, g, nx, ny } = dims;
    const PW = COLS * (u + g), PH = ROWS * (u + g);
    let raf = 0, last = performance.now(), isActive = false;
    let drag: { x: number; y: number; t: number; moved: boolean; id: number } | null = null;
    let cur = { x: 0, y: 0, on: false, tile: false };
    let lastBase = { cx: NaN, cy: NaN };
    const sc = () => scroller(el);

    const check = () => {
      const r = el.getBoundingClientRect();
      const s = sc();
      const top = s ? s.getBoundingClientRect().top : 0;
      const h = s ? s.clientHeight : innerHeight;
      const on = Math.abs(r.top - top) < 4 && r.height >= h - 4;
      if (on !== isActive) {
        isActive = on;
        setActive(on);
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(50, now - last) / 1000;
      last = now;
      check();
      const p = pan.current;
      if (!drag?.moved) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const f = Math.exp(-dt * 3.2);
        p.vx *= f;
        p.vy *= f;
        if (!reduce && !isActive && Math.hypot(p.vx, p.vy) < 12) p.x -= 14 * dt; // a slow drift while it's still arriving
      }
      // which copy sits top-left, and where
      const cx = Math.floor(-p.x / PW), cy = Math.floor(-p.y / PH);
      if (cx !== lastBase.cx || cy !== lastBase.cy) {
        lastBase = { cx, cy };
        setBase({ cx, cy });
      }
      const ox = p.x + cx * PW, oy = p.y + cy * PH;
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const c = copies.current[j * nx + i];
          if (c) c.style.transform = `translate3d(${(ox + i * PW).toFixed(1)}px,${(oy + j * PH).toFixed(1)}px,0)`;
        }
      if (pill.current) {
        pill.current.style.transform = `translate3d(${cur.x}px,${cur.y}px,0) translate(-50%,-50%) scale(${cur.on ? 1 : 0})`;
        pill.current.textContent = drag?.moved ? "" : cur.tile ? "Open" : "Drag";
        pill.current.classList.toggle("is-tile", cur.tile && !drag?.moved);
      }
    };
    raf = requestAnimationFrame(frame);

    const onDown = (e: PointerEvent) => {
      if (e.button > 0 || (e.target as HTMLElement).closest(".lns-wg__ui")) return;
      if (e.pointerType !== "mouse" && !isActive) return; // let a finger scroll the page until the grid has arrived
      drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, id: e.pointerId };
      pan.current.vx = pan.current.vy = 0;
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      cur.x = e.clientX - r.left;
      cur.y = e.clientY - r.top;
      cur.on = e.pointerType === "mouse" && !(e.target as HTMLElement).closest?.(".lns-wg__ui");
      cur.tile = !!(e.target as HTMLElement).closest?.(".lns-wg__tile");
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      if (!drag.moved) el.classList.add("is-dragging");
      drag.moved = true;
      const now = performance.now(), dts = Math.max(8, now - drag.t) / 1000;
      pan.current.x += dx;
      pan.current.y += dy;
      pan.current.vx = pan.current.vx * 0.4 + (dx / dts) * 0.6;
      pan.current.vy = pan.current.vy * 0.4 + (dy / dts) * 0.6;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.t = now;
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved) {
        const stop = (ev: Event) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        addEventListener("click", stop, { capture: true, once: true });
        setTimeout(() => removeEventListener("click", stop, { capture: true }), 0);
        if (performance.now() - drag.t > 90) pan.current.vx = pan.current.vy = 0;
      }
      el.classList.remove("is-dragging");
      drag = null;
    };
    const onLeave = () => (cur.on = false);
    // the wheel pans the grid once it fills the screen; before that it scrolls the page as usual
    const onWheel = (e: WheelEvent) => {
      if (!isActive) return;
      e.preventDefault();
      const k = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1;
      let dx = e.deltaX * k, dy = e.deltaY * k;
      if (e.shiftKey && !dx) [dx, dy] = [dy, 0];
      pan.current.x -= dx;
      pan.current.y -= dy;
    };
    el.addEventListener("pointerdown", onDown);
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", onDown);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("wheel", onWheel);
    };
  }, [dims]);

  // arrow keys pan too
  useEffect(() => {
    if (!active) return;
    const key = (e: KeyboardEvent) => {
      if (open) return;
      const m: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
      const d = m[e.key];
      if (!d) return;
      e.preventDefault();
      pan.current.vx += d[0] * 900;
      pan.current.vy += d[1] * 900;
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [active, open]);

  const back = () => {
    const s = scroller(sec.current);
    const by = -(s ? s.clientHeight : innerHeight) * 0.85;
    s ? s.scrollBy({ top: by, behavior: "smooth" }) : scrollBy({ top: by, behavior: "smooth" });
  };

  // hover: the picture leans toward the cursor
  const tilt = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    e.currentTarget.style.setProperty("--my", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  };

  const { u, g, nx, ny } = dims;
  const PW = COLS * (u + g), PH = ROWS * (u + g);
  return (
    <section ref={sec} className={"lns-wg" + (active ? " is-active" : "")} aria-label={TITLE}>
      <style>{CSS}</style>
      <div ref={plane} className="lns-wg__plane">
        {Array.from({ length: nx * ny }, (_, k) => {
          const i = k % nx, j = Math.floor(k / nx);
          const variant = (((base.cx + i + base.cy + j) % 2) + 2) % 2;
          return (
            <div key={k} ref={(el) => { copies.current[k] = el; }} className="lns-wg__copy" style={{ width: PW, height: PH }}>
              {PATTERN[variant].map(([ci, c, r, cs, rs, x, y, z, way], n) => {
                const cs_ = CASES[ci];
                if (!cs_) return null;
                return (
                  <button
                    key={n}
                    type="button"
                    className={"lns-wg__tile" + (cs * (u + g) - g < 150 ? " is-small" : "")}
                    style={{ left: c * (u + g), top: r * (u + g), width: cs * (u + g) - g, height: rs * (u + g) - g }}
                    onPointerMove={tilt}
                    onClick={(e) => setOpen({ i: ci, from: e.currentTarget.getBoundingClientRect() })}
                    aria-label={`${cs_.title}, ${cs_.kind}. Open the case study`}
                    tabIndex={active ? 0 : -1}
                  >
                    <span className="lns-wg__pic">
                      <Pic c={cs_} crop={[x, y, z]} way={way} />
                    </span>
                    <span className="lns-wg__cap">
                      <b>{cs_.title}</b>
                      <em>{[cs_.kind, cs_.year].filter(Boolean).join(" · ")}</em>
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="lns-wg__ui lns-wg__head">
        <p>{EYEBROW}</p>
        <h2>{TITLE}</h2>
      </div>
      <div className="lns-wg__ui lns-wg__foot">
        <button type="button" className="lns-wg__back" onClick={back}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" />
          </svg>
          {BACK}
        </button>
        <span className="lns-wg__hint">
          <i aria-hidden="true" />
          {HINT}
        </span>
      </div>
      <span ref={pill} className="lns-wg__pill" aria-hidden="true" />

      {open && <CaseStudy key={open.i} i={open.i} from={open.from} onClose={() => setOpen(null)} onNext={() => setOpen({ i: (open.i + 1) % CASES.length, from: null })} onCta={onCta} />}
    </section>
  );
}

export function CaseStudy({ i, from, onClose, onNext, onCta }: { i: number; from: DOMRect | null; onClose: () => void; onNext: () => void; onCta?: () => void }) {
  const c = CASES[i];
  const sheet = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const [going, setGoing] = useState(false);
  const reduce = typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // grow out of the tile you clicked
  useLayoutEffect(() => {
    const h = hero.current;
    closeBtn.current?.focus({ preventScroll: true });
    if (!h || !from || reduce) return;
    const z = h.getBoundingClientRect();
    h.animate(
      [
        { transform: `translate(${from.left - z.left}px,${from.top - z.top}px) scale(${from.width / z.width},${from.height / z.height})`, borderRadius: "12px" },
        { transform: "none", borderRadius: "20px" },
      ],
      { duration: 650, easing: "cubic-bezier(.65,0,.35,1)" }
    );
  }, []);

  const close = () => {
    if (going) return;
    setGoing(true);
    setTimeout(onClose, reduce ? 0 : 380);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation(); // close only the case study, not the layer under it
      e.preventDefault();
      close();
    };
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  });

  const meta: [string, string][] = [
    [LABELS.client, c.client],
    [LABELS.role, c.role],
    [LABELS.year, c.year],
    [LABELS.type, c.kind],
  ];
  const portrait = c.kind === "Flyer" || !!c.tall;
  // the picture's real shape, so a tall poster shows whole instead of cropped to a wide box
  const [nat, setNat] = useState<number | null>(() => {
    if (c.art || c.video || !c.img) return null;
    const im = new Image();
    im.src = c.img;
    return im.complete && im.naturalWidth ? im.naturalWidth / im.naturalHeight : null;
  });
  useEffect(() => {
    if (nat || c.art || c.video || !c.img) return;
    const im = new Image();
    im.onload = () => im.naturalWidth && setNat(im.naturalWidth / im.naturalHeight);
    im.src = c.img;
  }, [c.img]);
  const aspect = nat ? Math.max(0.5, Math.min(2.4, nat)) : c.art ? 2.2 : portrait ? 1.1 : 1.7;
  return (
    <div ref={sheet} className={"lns-wg__case lns-wg__ui" + (going ? " is-going" : "")} role="dialog" aria-modal="true" aria-label={c.title} onWheel={(e) => e.stopPropagation()}>
      <button ref={closeBtn} type="button" className="lns-wg__x" onClick={close} aria-label={LABELS.close}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <div className="lns-wg__in">
        <p className="lns-wg__cue">
          {LABELS.cue}
        </p>
        <div ref={hero} className={"lns-wg__hero" + (nat ? " is-whole" : "")} style={{ aspectRatio: String(aspect), ...(nat ? { width: `min(100%, calc(68vh * ${aspect.toFixed(3)}))` } : null) }}>
          {c.video && !reduce ? (
            <WarmVideo src={c.video} poster={c.img} autoPlay muted loop playsInline preload="auto" aria-hidden="true" />
          ) : (
            <Pic c={c} crop={portrait ? [50, 35, 1] : [50, 20, 1]} way={0} eager />
          )}
        </div>
        <div className="lns-wg__body">
          <div>
            <h3>{c.title}</h3>
            {c.brief && (
              <section>
                <h4>{LABELS.brief}</h4>
                <p>{c.brief}</p>
              </section>
            )}
            {c.did.length > 0 && (
              <section>
                <h4>{LABELS.did}</h4>
                <ul>
                  {c.did.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </section>
            )}
            {c.result && (
              <section>
                <h4>{LABELS.result}</h4>
                <p>{c.result}</p>
              </section>
            )}
          </div>
          <dl>
            {meta
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            {c.url && (
              <a href={c.url} target="_blank" rel="noreferrer">
                {LABELS.visit} ↗
              </a>
            )}
            {filmFor(c.title) && (
              <button type="button" className="lns-wg__film" onClick={() => openFilm(filmFor(c.title)!)}>
                <span aria-hidden="true">▶</span> {LABELS.film}
              </button>
            )}
          </dl>
        </div>
        {c.gallery.length > 0 && (
          <div className="lns-wg__gal">
            {c.gallery.map((src) => (
              <img key={src} src={src} alt="" />
            ))}
          </div>
        )}
        <div className="lns-wg__end">
          <button type="button" className="lns-wg__next" onClick={onNext}>
            {LABELS.next}: <b>{CASES[(i + 1) % CASES.length].title}</b> →
          </button>
          <button
            type="button"
            className="lns-wg__talk"
            onClick={() => {
              onCta?.();
              openContactOverlay();
            }}
          >
            {LABELS.talk}
            <span>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4.5 11.5l7-7M5.5 4.5h6v6" />
              </svg>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export const CSS = `
.lns-wg{--wg-bg:#141316;--wg-ink:#f3efe9;--wg-muted:rgba(243,239,233,.6);--wg-red:#ed1d04;--wg-paper:#cdc9c3;--wg-e:cubic-bezier(.65,0,.35,1);
  position:relative;height:100vh;height:100dvh;overflow:hidden;background:var(--wg-bg);color:var(--wg-ink);cursor:grab;
  font-family:var(--lns-body, system-ui, sans-serif);user-select:none;-webkit-user-select:none}
.lns-wg *{box-sizing:border-box}
.lns-wg.is-active{touch-action:none}
.lns-wg.is-dragging,.lns-wg.is-dragging *{cursor:grabbing!important}
.lns-wg__plane{position:absolute;inset:0}
.lns-wg__copy{position:absolute;left:0;top:0;will-change:transform}
.lns-wg__tile{position:absolute;margin:0;padding:0;border:0;border-radius:12px;background:#1d1c1f;overflow:hidden;cursor:inherit;color:inherit;font:inherit;text-align:left;
  transition:transform .45s var(--wg-e),box-shadow .45s var(--wg-e),opacity .45s;--mx:0;--my:0}
.lns-wg__pic{position:absolute;inset:0;overflow:hidden;border-radius:inherit}
.lns-wg__pic img{position:absolute;inset:-4%;width:108%;height:108%;object-fit:cover;display:block;transform:scale(var(--z,1));
  transition:transform .6s var(--wg-e),filter .45s}
.lns-wg__art{position:absolute;inset:0;display:grid;place-items:center}
.lns-wg__art svg{width:min(52%,120px);height:auto;transition:transform .6s var(--wg-e)}
.lns-wg__cap{position:absolute;left:10px;right:10px;bottom:10px;display:flex;flex-direction:column;gap:2px;padding:10px 12px;border-radius:9px;
  background:rgba(20,19,22,.82);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);transform:translateY(calc(100% + 12px));transition:transform .45s var(--wg-e)}
.lns-wg__cap b{font-family:var(--lns-display, system-ui, sans-serif);font-weight:800;font-size:15px;line-height:1.1}
.lns-wg__cap em{font:500 10px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-style:normal;letter-spacing:.1em;text-transform:uppercase;color:var(--wg-red)}
@media (hover:hover){
  .lns-wg__plane:has(.lns-wg__tile:hover) .lns-wg__tile:not(:hover){opacity:.55}
  .lns-wg__tile:hover{transform:translateY(-4px) scale(1.015);box-shadow:0 0 0 2px var(--wg-red),0 24px 50px rgba(0,0,0,.5);z-index:2}
  .lns-wg__tile:hover .lns-wg__pic img{transform:scale(calc(var(--z,1) * 1.07)) translate(calc(var(--mx) * -3%),calc(var(--my) * -3%))}
  .lns-wg__tile:hover .lns-wg__art svg{transform:rotate(-8deg) scale(1.1)}
  .lns-wg__tile:hover .lns-wg__cap{transform:none}
  .lns-wg.is-dragging .lns-wg__tile{opacity:1!important;transform:none!important;box-shadow:none!important}
  .lns-wg.is-dragging .lns-wg__cap{transform:translateY(calc(100% + 12px))!important}
}
@media (hover:none){.lns-wg__cap{transform:none;left:6px;right:6px;bottom:6px;padding:6px 8px}.lns-wg__cap b{font-size:12px}.lns-wg__tile.is-small .lns-wg__cap{display:none}}
.lns-wg__tile:focus-visible{outline:2px solid var(--wg-red);outline-offset:3px}
.lns-wg__head{position:absolute;left:clamp(16px,4vw,56px);top:clamp(20px,5vh,48px);z-index:3;pointer-events:none;
  padding:14px 18px 16px;border-radius:16px;background:rgba(20,19,22,.82);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
  border:1px solid rgba(243,239,233,.12)}
.lns-wg__head p{margin:0 0 6px;font:500 11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--wg-red)}
.lns-wg__head h2{margin:0;font-family:var(--lns-display, system-ui, sans-serif);font-weight:800;font-size:clamp(28px,4.6vw,64px);line-height:.9;color:var(--wg-ink)}
.lns-wg__foot{position:absolute;left:0;right:0;bottom:clamp(16px,4vh,32px);z-index:3;display:flex;justify-content:space-between;align-items:center;gap:12px;
  padding:0 clamp(16px,4vw,56px);pointer-events:none}
.lns-wg__back,.lns-wg__hint{pointer-events:auto;display:inline-flex;align-items:center;gap:10px;padding:10px 16px;border-radius:999px;
  background:rgba(20,19,22,.75);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid rgba(243,239,233,.16);color:var(--wg-ink);
  font:500 13px/1 var(--lns-body, system-ui, sans-serif)}
.lns-wg__back{cursor:pointer;margin:0}
.lns-wg__back svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.lns-wg__back:hover{background:var(--wg-red);border-color:var(--wg-red)}
.lns-wg__back:focus-visible{outline:2px solid var(--wg-red);outline-offset:3px}
.lns-wg__hint{pointer-events:none;color:var(--wg-muted);font-size:12px}
.lns-wg__hint i{width:22px;height:22px;border-radius:50%;border:1.5px solid currentColor;position:relative;animation:lnsWgHint 2.4s var(--wg-e) infinite}
.lns-wg__hint i::after{content:"";position:absolute;left:50%;top:50%;width:5px;height:5px;margin:-2.5px;border-radius:50%;background:var(--wg-red)}
@keyframes lnsWgHint{0%,100%{transform:translate(0,0)}25%{transform:translate(5px,-3px)}50%{transform:translate(-4px,4px)}75%{transform:translate(3px,4px)}}
.lns-wg__pill{position:absolute;left:0;top:0;z-index:4;pointer-events:none;display:grid;place-items:center;min-width:58px;height:58px;padding:0 12px;border-radius:999px;
  background:var(--wg-ink);color:#141316;font:600 12px/1 var(--lns-body, system-ui, sans-serif);transition:transform .25s var(--wg-e),background .25s,color .25s;transform:scale(0)}
.lns-wg__pill.is-tile{background:var(--wg-red);color:#fff}
.lns-wg__pill:empty{min-width:14px;height:14px;padding:0}
@media (hover:none){.lns-wg__pill{display:none}}
@media (hover:hover){.lns-wg{cursor:none}.lns-wg__tile{cursor:none}.lns-wg__ui,.lns-wg__ui *{cursor:auto}.lns-wg__back,.lns-wg__case button,.lns-wg__case a{cursor:pointer}}

/* the case study */
.lns-wg__case{position:fixed;inset:0;z-index:60;overflow-y:auto;overscroll-behavior:contain;background:var(--wg-paper);color:#28272a;user-select:text;-webkit-user-select:text;
  touch-action:auto;animation:lnsWgCase .5s var(--wg-e)}
.lns-wg__case.is-going{animation:lnsWgOut .38s var(--wg-e) forwards}
@keyframes lnsWgCase{from{background:rgba(205,201,195,0)}}
@keyframes lnsWgOut{to{opacity:0;transform:translateY(24px)}}
.lns-wg__in{width:min(1100px,100%);margin:0 auto;padding:clamp(72px,10vh,104px) clamp(16px,4vw,48px) 56px}
.lns-wg__in > *:not(.lns-wg__hero){animation:lnsWgUp .6s var(--wg-e) .25s both}
@keyframes lnsWgUp{from{opacity:0;transform:translateY(18px)}}
.lns-wg__cue{margin:0 0 14px;font:500 11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--wg-red)}
.lns-wg__hero{position:relative;width:100%;max-height:68vh;border-radius:20px;overflow:hidden;background:#1d1c1f;transform-origin:0 0;box-shadow:0 30px 70px rgba(40,39,42,.25)}
.lns-wg__hero img,.lns-wg__hero video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 0}
.lns-wg__hero.is-whole{margin-inline:auto}
.lns-wg__hero.is-whole img{object-fit:contain;object-position:50% 50%}
.lns-wg__hero .lns-wg__art svg{width:min(26%,200px)}
.lns-wg__body{display:grid;grid-template-columns:1fr 260px;gap:clamp(24px,5vw,72px);margin-top:clamp(28px,5vh,48px)}
.lns-wg__body h3{margin:0 0 24px;font-family:var(--lns-display, system-ui, sans-serif);font-weight:800;font-size:clamp(36px,5.5vw,72px);line-height:.92}
.lns-wg__body h4{margin:0 0 8px;font:500 11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;color:rgba(40,39,42,.55)}
.lns-wg__body section{margin-bottom:24px}
.lns-wg__body p{margin:0;font-size:clamp(17px,1.6vw,21px);line-height:1.45;max-width:46ch}
.lns-wg__body ul{margin:0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:8px}
.lns-wg__body li{padding:8px 14px;border:1px solid rgba(40,39,42,.2);border-radius:999px;font-size:14px}
.lns-wg__body dl{margin:0;align-self:start;display:grid;gap:14px;padding-top:10px;border-top:1px solid rgba(40,39,42,.2)}
.lns-wg__body dl div{display:flex;justify-content:space-between;gap:12px;padding-bottom:12px;border-bottom:1px solid rgba(40,39,42,.12)}
.lns-wg__body dt{font:500 11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.1em;text-transform:uppercase;color:rgba(40,39,42,.55)}
.lns-wg__body dd{margin:0;text-align:right;font-weight:600;font-size:14px}
.lns-wg__body dl a{color:#28272a;font-weight:600;text-decoration:none;border-bottom:1.5px solid var(--wg-red);justify-self:start}
.lns-wg__film{justify-self:start;display:inline-flex;align-items:center;gap:8px;margin:4px 0 0;padding:10px 16px 10px 12px;border:0;border-radius:999px;cursor:pointer;
  background:#28272a;color:#d8d5ce;font:600 14px/1 var(--lns-body, system-ui, sans-serif);transition:background .25s}
.lns-wg__film span{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--wg-red,#ed1d04);color:#fff;font-size:9px;padding-left:2px}
.lns-wg__film:hover{background:var(--wg-red,#ed1d04)}
.lns-wg__film:focus-visible{outline:2px solid var(--wg-red,#ed1d04);outline-offset:3px}
.lns-wg__gal{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-top:24px}
.lns-wg__gal img{width:100%;border-radius:14px;display:block}
.lns-wg__end{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-top:40px;padding-top:24px;border-top:1px solid rgba(40,39,42,.2)}
.lns-wg__next{margin:0;padding:0;border:0;background:none;color:#28272a;font:500 16px/1.3 var(--lns-body, system-ui, sans-serif);text-align:left}
.lns-wg__next b{font-weight:700}
.lns-wg__next:hover b{color:var(--wg-red)}
.lns-wg__talk{display:inline-flex;align-items:center;gap:14px;margin:0;padding:6px 6px 6px 20px;border:0;border-radius:999px;background:#28272a;color:var(--wg-paper);font:600 15px/1 var(--lns-body, system-ui, sans-serif)}
.lns-wg__talk span{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:var(--wg-red);color:#fff;transition:transform .35s var(--wg-e)}
.lns-wg__talk svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.lns-wg__talk:hover span{transform:rotate(45deg)}
.lns-wg__x{position:fixed;right:clamp(16px,4vw,56px);top:clamp(20px,4vh,40px);z-index:2;display:grid;place-items:center;width:44px;height:44px;margin:0;padding:0;
  border:1px solid rgba(40,39,42,.25);border-radius:50%;background:rgba(205,201,195,.85);color:#28272a}
.lns-wg__x svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
.lns-wg__x:hover{background:var(--wg-red);border-color:var(--wg-red);color:#fff}
.lns-wg__case button:focus-visible,.lns-wg__case a:focus-visible{outline:2px solid var(--wg-red);outline-offset:3px}
@media (max-width:720px){
  .lns-wg__body{grid-template-columns:1fr}
  .lns-wg__body dl{order:-1}
  .lns-wg__foot{flex-direction:column;align-items:flex-start}
  .lns-wg__hint{font-size:11px;padding:8px 12px}
}
@media (prefers-reduced-motion:reduce){.lns-wg *{animation:none!important;transition:none!important}}
`;
