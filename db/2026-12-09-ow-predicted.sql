-- Overwatch accounts page: the owner's predicted rank per role, as JSON like {"tank":{"rank":"Platinum 4","games":3}}.
-- Kept apart from rank_json, so "Update ranks" never overwrites it. NULL = no predictions.
ALTER TABLE ow_accounts ADD COLUMN predicted TEXT;
