-- Starter fee dictionary: the junk fees from the spec plus common aliases.
-- Extend this from real statements; the admin panel edits it in production.
insert into fee_dictionary (alias, fee_type, bucket, explanation) values
  ('pci non-compliance fee', 'pci_non_compliance', 'junk', 'A penalty for not completing a yearly security questionnaire. Usually removed once the form is filed.'),
  ('pci non compliance', 'pci_non_compliance', 'junk', 'A penalty for not completing a yearly security questionnaire. Usually removed once the form is filed.'),
  ('statement fee', 'statement_fee', 'junk', 'A charge for producing your monthly statement.'),
  ('annual fee', 'annual_fee', 'junk', 'A yearly charge with no specific service behind it.'),
  ('monthly minimum', 'monthly_minimum', 'junk', 'A top-up charged when your processing fees fall below a set amount.'),
  ('batch fee', 'batch_fee', 'junk', 'A charge each time you close out the day''s transactions.'),
  ('regulatory fee', 'regulatory_fee', 'junk', 'A processor fee named to sound official; no regulator requires it.'),
  ('compliance fee', 'compliance_fee', 'junk', 'A processor fee named to sound official; no regulator requires it.'),
  ('account maintenance fee', 'account_maintenance', 'junk', 'A monthly charge for keeping your account open.'),
  ('irs fee', 'tin_fee', 'junk', 'A charge tied to tax ID reporting, often billed even when your tax ID is on file.'),
  ('tin fee', 'tin_fee', 'junk', 'A charge tied to tax ID reporting, often billed even when your tax ID is on file.'),
  ('non-qualified surcharge', 'nonqual_surcharge', 'junk', 'An extra rate charged on tiered plans for cards the processor labels non-qualified.'),
  ('interchange', 'interchange', 'interchange', 'The fee set by the card networks and paid to the bank that issued the card.'),
  ('visa assessment', 'brand_assessment', 'card_brand', 'Visa''s network fee on your volume.'),
  ('mastercard assessment', 'brand_assessment', 'card_brand', 'Mastercard''s network fee on your volume.'),
  ('discover assessment', 'brand_assessment', 'card_brand', 'Discover''s network fee on your volume.'),
  ('amex assessment', 'brand_assessment', 'card_brand', 'American Express''s network fee on your volume.'),
  ('discount rate', 'discount_rate', 'processor_markup', 'The processor''s percentage charge on your volume.'),
  ('transaction fee', 'transaction_fee', 'processor_markup', 'The processor''s charge per sale.'),
  ('authorization fee', 'auth_fee', 'processor_markup', 'The processor''s charge each time a card is checked.')
on conflict (alias) do nothing;
