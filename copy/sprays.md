# Sprays and the harvest interval

A pesticide label gives the days to wait between the last spray and harvest (the pre-harvest interval, PHI). Crops picked sooner carry residues. The app never guesses the number: the farmer copies it from the label.

## Record tile
- Tile: Sprayed a field
- Tile note: Product and days before harvest

## Form
- Heading: Sprayed a field
- Field: Which field
- Field: Product. Placeholder: Name on the bottle or sachet
- Field: Days to wait before harvest. Note: On the label as "PHI" or "pre-harvest interval". Leave it empty if the label doesn't say.
- Day choices: Today, Yesterday, pick a day
- Error, no product: Write the product's name.
- Error, days out of range: Check the days on the label.
- Save button: Save
- Saved, with days: Sprayed {field}. Safe to harvest from {date}.
- Saved, no days: Sprayed {field}. Read the label for the days to wait before harvest.

## On the field's plan
- Banner title: Do not harvest before {date}
- Banner title, only sprays with no days: Read the label before you harvest
- Banner line: {product} sprayed on {date}. The label says {n} days.
- Banner line, no days: {product} sprayed on {date}. No harvest interval entered: read the label before you harvest.
- Section: Sprays this season
- Row: {product}, sprayed {date}. Safe from {date} / No interval entered
- The section shows only once a spray is recorded.
- Delete: Delete the spray of {product} on {date}?
- Harvest job note: Wait until {date}: {product} was sprayed on {date}.
- Spray job button: Record the spray
- Spray job note, from a week before harvest: Harvest starts around {date}. Check the label's days before harvest: a long wait can hold up picking.
- Spray job note, once harvest is open: The harvest window is open. Check the label's days before harvest: nothing from the sprayed part can be picked until they pass.

## Today alert, only near harvest
- Title: Not safe to harvest yet: wait until {date}
- Detail: {product} sprayed on {date}, {n} days on the label.
- Title, no days: Read the label before you harvest
- Detail, no days: {product} sprayed on {date} with no harvest interval entered.

## Recording a harvest or crop sale inside the interval
- Warning: {product} was sprayed on {date}. Crops from the sprayed part are not safe to eat or sell before {date}.

## Cowpea storage (added to the cowpea harvest job's "How")
- Pick pods as they dry. Check the grain is dry with the salt-bottle test, then store in triple-layer hermetic bags such as PICS to stop bruchid weevils. Do not use Sniper or any other dichlorvos (DDVP) on stored beans: NAFDAC stopped its sale in open markets in 2019 because the residues harm people, and they got Nigerian beans turned back at the EU border.

Humanizer pass: done.
