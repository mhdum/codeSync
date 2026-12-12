export interface SelectedProject {
  project_id?: string;
  projectId?: string;
  id?: string;
  name?: string;
  projectName?: string;
  ownerid?: string;
  role?: "editor" | "viewer" | string;
  createdAt?: unknown;
}

export interface LineChangeEntry {
  line: string;
  index: number;
}

export interface ProposalChanges {
  addedLines: LineChangeEntry[];
  removedLines: LineChangeEntry[];
  modifiedLines: { oldLine: string; newLine: string; index: number }[];
}

export interface ChangeProposal {
  id: string;
  fileId?: string;
  proposerId?: string;
  proposerEmail?: string;
  content: string;
  originalContent?: string | null;
  changeType?: string;
  changes?: ProposalChanges;
  status?: string;
}
