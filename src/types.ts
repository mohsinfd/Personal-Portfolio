export interface Skin {
  name: string;
  wear: string;
  float: string;
  category: string;
  caption: string;
  imageUrl: string;
}

export interface GitHubProject {
  title: string;
  subtitle: string;
  description: string;
  output: string;
  repoUrl?: string;
  cta?: string;
  imageUrl: string;
  imageAlt: string;
}

export interface CSSkin {
  id: string;
  name: string;
  weapon?: string;
  wear?: string;
  float?: string;
  category?: string;
  caption?: string;
  imageUrl?: string;
}
