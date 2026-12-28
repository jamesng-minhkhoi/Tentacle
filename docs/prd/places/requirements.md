# Places: requirements

## Problem
I have a long list of places where a product can be promoted: launch sites, directories, groups, subreddits, lists, press. It lived in a separate repo as data files, with no way to say which product goes where, what I already posted, or what I wrote for it.

## User stories
- As the owner, I see the best places first and which of my products suit each one.
- I keep a list per product: to do, later, posted.
- I open a place to read how to get in, what works there, its rules and its cost.
- I write the post for that product and that place, or have it drafted from the product's Knowledge, then post it myself.
- I record the link and how it did.
- I add places I find, and remember the ones not worth my time.

## Acceptance criteria
- One screen for all products: a place per row, a product per column. Cells show add, to do, later, posted, or a dot for "does not fit".
- Search and filter by kind, language and cost. Views: Best first, My lists, Skip.
- What a product is (Mac, iOS, Android, Web, Game, Open source, Developer tool, AI) decides which places suit it. A guess is made from the product; I can change it from the column heading.
- Every change happens at once and offers Undo.
- Drafts use only the product's Knowledge. Vietnamese places get Vietnamese. Nothing is made up.
- The list itself is private data: it is kept in the local database, never in this repo.

## Non-goals
- Posting for me. Tentacle never signs in to these places or sends anything to them.
- Reading numbers from these places.
- Finding new places by itself.

## Metric
I post to places from this list and know, per product, what is left.
