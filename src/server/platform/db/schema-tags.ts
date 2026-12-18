// M50 (plan §10): the tag hierarchy beside the `tag` table: a tag under another (category under
// system, subtopic under category, many-to-many) and the other names a tag goes by.

interface TagLinkTable {
  owner_id: string;
  child_id: string;
  parent_id: string;
}

interface TagAliasTable {
  owner_id: string;
  alias: string;
  tag_id: string;
}

export interface TagTables {
  tag_link: TagLinkTable;
  tag_alias: TagAliasTable;
}
