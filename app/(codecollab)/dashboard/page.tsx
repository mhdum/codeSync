"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

import {
  Bar,
  BarChart,
  Pie,
  PieChart,
  CartesianGrid,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import {
  ChartContainer,
  ChartTooltipContent,
  ChartTooltip,
} from "@/components/ui/chart";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Send } from "lucide-react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/errorUtils";

interface Project {
  name: string;
  createdAt: Date;
  project_id?: string;
  ownerId?: string | null;
  role?: "owner" | "collaborator";
}

interface RawApiProject {
  project_id?: string;
  id?: string;
  name?: string;
  ownerid?: string;
  ownerId?: string;
  createdAt?: { seconds?: number } | string | Date;
  files?: { file_extension?: string }[];
}

type CompletedProject = {
  projectId: string;
  projectTitle: string;
  completedAt?: { seconds: number };
};

type CreatedProject = {
  projectId: string;
  projectTitle: string;
  createdAt?: { seconds: number };
};

function DashboardContent() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [projectName, setProjectName] = useState("Project 1");
  const [error, setError] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  // const [loadingProfile, setLoadingProfile] = useState(true);
  const dialogCloseRef = useRef<HTMLButtonElement>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);
  const inviteCloseRef = useRef<HTMLButtonElement>(null);
  // const [projectFiles, setProjectFiles] = useState<any[]>([]);
  const [languagesChartData, setLanguagesChartData] = useState<
    { name: string; value: number; fill: string }[]
  >([]);

  // const [dynamicConfig, setDynamicConfig] = useState<Record<
  //   string,
  //   { label: string; color: string }
  // > | null>(null);

  // const [userProfile, setUserProfile] = useState<{
  //   name?: string;
  //   email?: string;
  //   image?: string;
  // } | null>(null);

  const [selectedProjects, setSelectedProjects] = useState<Project[]>([]);

  const [ownedProjects, setOwnedProjects] = useState<Project[]>([]);

  const [stats, setStats] = useState({
    completedPercentage: 0,
    nonCompletedPercentage: 0,
  });

  const [projectStats, setProjectStats] = useState<{
    completedProjects: CompletedProject[];
    createdProjects: CreatedProject[];
  }>({
    completedProjects: [],
    createdProjects: [],
  });

  const [durationsLoading, setDurationsLoading] = useState(true);
  const [loading, setLoading] = useState(true);

  const searchParams = useSearchParams();

  // function generateDynamicConfig(languages: string[]) {
  //   const config: Record<string, { label: string; color: string }> = {};

  //   languages.forEach((lang, i) => {
  //     config[lang.toLowerCase()] = {
  //       label: lang,
  //       color: chartColors[i % chartColors.length], // rotate colors safely
  //     };
  //   });

  //   return config;
  // }

  const fetchLanguages = async (userEmail: string) => {
    const res = await fetch(`/api/project/files/get?ownerid=${encodeURIComponent(userEmail)}`);
    if (!res.ok) return;
    const data: { projects?: RawApiProject[] } = await res.json();

    const languageCount: Record<string, number> = {
      java: 0,
      c: 0,
      cpp: 0,
      python: 0,
      others: 0,
    };

    (data.projects || []).forEach((project) => {
      (project.files || []).forEach((file) => {
        const ext = file.file_extension?.toLowerCase();

        switch (ext) {
          case "java":
            languageCount.java++;
            break;
          case "c":
            languageCount.c++;
            break;
          case "cpp":
          case "cc":
          case "cxx":
            languageCount.cpp++;
            break;
          case "py":
            languageCount.python++;
            break;
          default:
            languageCount.others++;
        }
      });
    });

    const formatted = [
      { name: "Java", value: languageCount.java, fill: "var(--color-java)" },
      { name: "C", value: languageCount.c, fill: "var(--color-c)" },
      { name: "C++", value: languageCount.cpp, fill: "var(--color-cpp)" },
      {
        name: "Python",
        value: languageCount.python,
        fill: "var(--color-python)",
      },
      {
        name: "Others",
        value: languageCount.others,
        fill: "var(--color-others)",
      },
    ];

    setLanguagesChartData(formatted);
    // const uniqueLanguages = languagesChartData.map((l) => l.name);
    // const dynamicConfigData = generateDynamicConfig(uniqueLanguages);
    // setDynamicConfig(dynamicConfigData);
  };

  useEffect(() => {
    if (status === "loading") return;
    const loadStats = async () => {
      const userEmail = session?.user?.email?.toLowerCase() || localStorage.getItem("userEmail");
      if (!userEmail) {
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(
          `/api/project/status/summary?userEmail=${encodeURIComponent(userEmail)}`
        );
        if (res.ok) {
          const data = await res.json();
          setStats({
            completedPercentage: data.completedPercentage ?? 0,
            nonCompletedPercentage: data.nonCompletedPercentage ?? 0,
          });
        }
        await fetchLanguages(userEmail);
      } finally {
        setLoading(false);
      }
    };

    loadStats();
  }, [status, session]);

  useEffect(() => {
    if (status === "authenticated" && session?.user?.email) {
      localStorage.setItem("userEmail", session.user.email.toLowerCase());
    }
  }, [status, session]);

  const parseCreatedAt = (raw: unknown): Date => {
    if (!raw) return new Date();
    if (typeof raw === "object" && "seconds" in raw && typeof (raw as { seconds?: number }).seconds === "number") {
      return new Date(((raw as { seconds: number }).seconds) * 1000);
    }
    if (typeof raw === "string") return new Date(raw);
    if (raw instanceof Date) return raw;
    return new Date();
  };

  const fetchOwned = useCallback(async (email: string): Promise<Project[]> => {
    try {
      const res = await fetch(
        `/api/project/get?ownerid=${encodeURIComponent(email)}`
      );
      if (!res.ok) return [];
      const json: { projects?: RawApiProject[] } = await res.json();
      return (json.projects || []).map((p) => ({
        project_id: p.project_id ?? p.id,
        name: p.name ?? "Untitled",
        ownerId: p.ownerid ?? email,
        createdAt: parseCreatedAt(p.createdAt),
        role: "owner" as const,
      }));
    } catch {
      toast.error("Error fetching owned projects");
      return [];
    }
  }, []);

  const fetchCollaborated = useCallback(async (email: string): Promise<Project[]> => {
    try {
      const res = await fetch(
        `/api/collaborations/get?email=${encodeURIComponent(email)}`
      );
      if (!res.ok) return [];
      const json: { projects?: RawApiProject[] } = await res.json();
      return (json.projects || []).map((p) => ({
        project_id: p.project_id ?? p.id,
        name: p.name ?? "Untitled",
        ownerId: p.ownerId ?? p.ownerid ?? null,
        createdAt: parseCreatedAt(p.createdAt),
        role: "collaborator" as const,
      }));
    } catch {
      toast.error("Error fetching collaborated projects");
      return [];
    }
  }, []);

  useEffect(() => {
    if (status === "loading") return;
    const email = session?.user?.email?.toLowerCase() || localStorage.getItem("userEmail");
    if (!email) {
      setLoadingProjects(false);
      setDurationsLoading(false);
      return;
    }

    const loadAll = async () => {
      setLoadingProjects(true);
      try {
        const [owned, collaborated] = await Promise.all([
          fetchOwned(email),
          fetchCollaborated(email),
        ]);

        setOwnedProjects(owned);

        const map = new Map<string, Project>();
        [...owned, ...collaborated].forEach((p) => {
          if (!p.project_id) return;
          if (!map.has(p.project_id)) map.set(p.project_id, p);
          else {
            const existing = map.get(p.project_id);
            if (existing && existing.role !== "owner" && p.role === "owner") {
              map.set(p.project_id, p);
            }
          }
        });
        setProjects(Array.from(map.values()));
      } catch (err: unknown) {
        toast.error(getErrorMessage(err, "Error loading projects"));
      } finally {
        setLoadingProjects(false);
      }
    };

    const fetchProfile = async () => {
      try {
        const res = await fetch(
          `/api/profile/get?email=${encodeURIComponent(email)}`
        );
        if (!res.ok) return;
      } catch {
        toast.error("Error fetching profile");
      }
    };

    const fetchStats = async () => {
      try {
        setDurationsLoading(true);
        const res = await fetch(
          `/api/project/project-stats?userEmail=${encodeURIComponent(email)}`
        );
        if (!res.ok) {
          toast.error("Error fetching project statistics");
          return;
        }

        const data = await res.json();
        setStats({
          completedPercentage: data.completedPercentage ?? 0,
          nonCompletedPercentage: data.nonCompletedPercentage ?? 0,
        });
        setProjectStats({
          completedProjects: Array.isArray(data.completedProjects)
            ? data.completedProjects
            : [],
          createdProjects: Array.isArray(data.createdProjects)
            ? data.createdProjects
            : [],
        });
      } catch {
        // ignore transient stats error
      } finally {
        setDurationsLoading(false);
      }
    };

    loadAll();
    fetchStats();
    fetchProfile();
  }, [status, session, searchParams, fetchOwned, fetchCollaborated]);

  useEffect(() => {
    if (status !== "authenticated" || !session?.user?.email) return;
    const pendingInvite = localStorage.getItem("pendingInvite");
    const email = session.user.email.trim().toLowerCase();
    if (pendingInvite && email) {
      (async () => {
        try {
          const res = await fetch("/api/invite/accept", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ inviteId: pendingInvite, email }),
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok) {
            localStorage.removeItem("pendingInvite");
            window.location.href = "/dashboard?refresh=true";
          } else {
            if (res.status === 403 || res.status === 404) {
              localStorage.removeItem("pendingInvite");
            }
            toast.error(data.error || "Failed to accept pending invite");
          }
        } catch {
          toast.error("Error accepting pending invite");
        }
      })();
    }
  }, [status, session]);

  const parseTimestampToMs = (raw: unknown): number | null => {
    if (!raw) return null;
    if (typeof raw === "object") {
      const obj = raw as { seconds?: number; _seconds?: number };
      const seconds = obj.seconds ?? obj._seconds;
      if (typeof seconds === "number") return seconds * 1000;
    }
    if (raw instanceof Date) return raw.getTime();
    if (typeof raw === "string") {
      const t = Date.parse(raw);
      return isNaN(t) ? null : t;
    }
    if (typeof raw === "number") return raw;
    return null;
  };

  const projectDurations = useMemo(() => {
    if (!projectStats.completedProjects.length) return [];

    return projectStats.completedProjects.map((proj) => {
      const created = projectStats.createdProjects.find(
        (c) => c.projectId === proj.projectId
      );

      const createdAtMs = parseTimestampToMs(created?.createdAt);
      const completedAtMs = parseTimestampToMs(proj?.completedAt);

      if (!createdAtMs || !completedAtMs) {
        return {
          projectTitle: proj.projectTitle,
          durationDays: 0,
        };
      }

      const durationMs = completedAtMs - createdAtMs;
      const durationDays = Math.max(
        0,
        Math.ceil(durationMs / (1000 * 60 * 60 * 24))
      );

      return {
        projectTitle: proj.projectTitle,
        durationDays,
      };
    });
  }, [projectStats]);

  if (status === "loading") return <p>Loading...</p>;
  if (status === "unauthenticated")
    return (
      <button
        onClick={() => signOut({ callbackUrl: "/login" })}
        className="px-4 py-2 bg-red-500 text-white rounded"
      >
        Please log in
      </button>
    );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = projectName?.trim();
    if (!trimmed) {
      setError("Project name is required");
      return;
    }
    setError("");

    const ownerid = localStorage.getItem("userEmail");
    if (!ownerid) {
      toast.error("No owner ID found. Make sure you're logged in.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/project/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, ownerid }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || "Failed to create project");

      const newProj: Project = {
        name: trimmed,
        createdAt: new Date(),
        project_id: json.project_id,
      };
      // ✅ Update both project lists
      setProjects((prev) => [newProj, ...prev]);
      setOwnedProjects((prev) => [newProj, ...prev]); // <---- add this line

      setProjectName("Project 1");
      dialogCloseRef.current?.click();
      toast.success(`Project "${trimmed}" created successfully!`);
    } catch {
      toast.error("Error creating project.");
    } finally {
      setIsSaving(false);
    }
  };

  // Send Invite
  const handleSendInvite = async () => {
    if (!inviteEmail) return toast.error("Please enter an email address.");
    if (selectedProjects.length === 0)
      return toast.error("Please select at least one project.");

    const senderId = localStorage.getItem("userEmail");
    if (!senderId) return toast.error("Missing sender info.");

    setSendingInvite(true);
    try {
      const res = await fetch("/api/invite/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail,
          selectedProjects,
          senderId,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to send invite");

      toast.success(`✅ Invitation sent to ${inviteEmail}`);
      setInviteEmail("");
      setSelectedProjects([]);
      inviteCloseRef.current?.click();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Error sending invite."));
      console.error("Error sending invite:", err);
    } finally {
      setSendingInvite(false);
    }
  };

  const langToColorKey: Record<string, string> = {
    JavaScript: "javascript",
    Python: "python",
    Java: "java",
    TypeScript: "typescript",
    "C++": "cpp",
    C: "c",
    SQL: "sql",
    Others: "others",
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Header */}
      <header className="bg-white dark:bg-gray-900 border-b dark:border-gray-700 p-4 flex justify-between items-center">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
          Dashboard
        </h2>
        <div className="flex items-center space-x-4">
          {/* Send Invite Dialog */}
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="default" className="flex items-center gap-2">
                <Send className="w-4 h-4" />
                Send Invite
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Send Collaboration Invite</DialogTitle>
                <DialogDescription>
                  Type the email of the person you want to invite and select the
                  project(s)
                  <br />
                  <span className="text-sm text-muted-foreground">
                    The recipient will be added with{" "}
                    <strong>viewer-only access</strong>.
                  </span>
                </DialogDescription>
              </DialogHeader>

              <div className="mt-4 space-y-3">
                <Label htmlFor="inviteEmail">Email</Label>
                <Input
                  id="inviteEmail"
                  type="email"
                  placeholder="example@gmail.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />

                <Label className="mt-4">Select Project(s)</Label>
                {loadingProjects ? (
                  <div className="flex items-center gap-2 mt-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading projects...</span>
                  </div>
                ) : ownedProjects.length === 0 ? (
                  <p className="text-sm text-gray-500 mt-2">
                    No projects available to invite collaborators to.
                  </p>
                ) : (
                  <div className="space-y-2 mt-2 max-h-60 overflow-y-auto">
                    {ownedProjects.map((project) => (
                      <div
                        key={project.project_id}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="checkbox"
                          id={`project-${project.project_id}`}
                          checked={selectedProjects.some(
                            (p) => p.project_id === project.project_id
                          )}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedProjects((prev) => [...prev, project]);
                            } else {
                              setSelectedProjects((prev) =>
                                prev.filter(
                                  (p) => p.project_id !== project.project_id
                                )
                              );
                            }
                          }}
                          className="w-4 h-4"
                        />
                        <label
                          htmlFor={`project-${project.project_id}`}
                          className="text-sm"
                        >
                          {project.name}
                        </label>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <DialogFooter className="mt-6 flex justify-between">
                <DialogClose asChild>
                  <Button variant="outline" ref={inviteCloseRef}>
                    Cancel
                  </Button>
                </DialogClose>
                <Button
                  onClick={handleSendInvite}
                  disabled={
                    sendingInvite ||
                    selectedProjects.length === 0 ||
                    !inviteEmail
                  }
                >
                  {sendingInvite ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Sending...
                    </>
                  ) : (
                    "Send Invite"
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">New Project</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>Create New Project</DialogTitle>
                  <DialogDescription>
                    Add details to make a new project
                  </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 mt-4">
                  <div className="grid gap-3">
                    <Label htmlFor="projectname">Project Name</Label>
                    <Input
                      id="projectname"
                      name="projectname"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="Enter project name"
                    />
                    {error && (
                      <p className="text-red-500 text-sm mt-1">{error}</p>
                    )}
                  </div>
                </div>

                <DialogFooter className="mt-6">
                  <DialogClose asChild>
                    <Button variant="outline" ref={dialogCloseRef}>
                      Cancel
                    </Button>
                  </DialogClose>
                  <Button type="submit" disabled={isSaving}>
                    {isSaving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-2 inline-block" />
                        Saving...
                      </>
                    ) : (
                      "Save changes"
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          <Button
            variant="destructive"
            onClick={async () => {
              // Clear local storage
              localStorage.removeItem("userEmail");
              // Sign out from NextAuth
              await signOut({ redirect: false });
              // Redirect to home page
              window.location.href = "/";
            }}
          >
            Logout
          </Button>
        </div>
      </header>

      {/* Dashboard Content */}
      <main className="flex-1 p-6 overflow-auto bg-gray-50 dark:bg-gray-950">
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Project Statistics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2   gap-4">
                {/* Project Completion Status */}
                <Card
                  onClick={() => router.push("/projectDetails/status")}
                  className="cursor-pointer transition-transform hover:scale-[1.02] "
                >
                  <CardHeader>
                    <CardTitle className="text-lg">
                      Project Completion Status
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="h-[260px] flex justify-center items-center">
                    <ChartContainer
                      config={{
                        completed: {
                          label: "Completed",
                          color: "hsl(var(--chart-1))",
                        },
                        nonCompleted: {
                          label: "Non-Completed",
                          color: "hsl(var(--chart-2))",
                        },
                      }}
                      className="w-full h-full"
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={
                              loading
                                ? [
                                    { name: "Completed", value: 0 },
                                    { name: "Non-Completed", value: 100 },
                                  ]
                                : [
                                    {
                                      name: "Completed",
                                      value: stats.completedPercentage,
                                      fill: "var(--color-completed)",
                                    },
                                    {
                                      name: "Non-Completed",
                                      value: stats.nonCompletedPercentage,
                                      fill: "var(--color-nonCompleted)",
                                    },
                                  ]
                            }
                            dataKey="value"
                            nameKey="name"
                            innerRadius="60%"
                            outerRadius="80%"
                            paddingAngle={5}
                          />
                          <ChartTooltip content={<ChartTooltipContent />} />
                        </PieChart>
                      </ResponsiveContainer>
                    </ChartContainer>
                  </CardContent>
                </Card>

                {/* Languages Used */}
                <Link href="/projectDetails/languages" className="block">
                  {languagesChartData && languagesChartData.length > 0 ? (
                    <Card className="transition-transform hover:scale-[1.02] cursor-pointer">
                      <CardHeader>
                        <CardTitle className="text-lg">
                          Languages Used
                        </CardTitle>
                      </CardHeader>

                      <CardContent className="h-[260px] flex justify-center items-center">
                        <ChartContainer
                          config={{
                            javascript: {
                              label: "JavaScript",
                              color: "hsl(var(--chart-1))",
                            },
                            python: {
                              label: "Python",
                              color: "hsl(var(--chart-2))",
                            },
                            java: {
                              label: "Java",
                              color: "hsl(var(--chart-3))",
                            },
                            typescript: {
                              label: "TypeScript",
                              color: "hsl(var(--chart-4))",
                            },
                            cpp: {
                              label: "C++",
                              color: "hsl(var(--chart-5))",
                            },
                            c: {
                              label: "C",
                              color: "hsl(var(--chart-6))",
                            },
                            sql: {
                              label: "SQL",
                              color: "hsl(var(--chart-7))",
                            },
                            others: {
                              label: "Others",
                              color: "hsl(var(--chart-8))",
                            },
                          }}
                          className="w-full h-full"
                        >
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={languagesChartData
                                  .filter((item) => item.value > 0)
                                  .map((item) => ({
                                    ...item,
                                    fill: `var(--color-${
                                      langToColorKey[item.name] ?? "others"
                                    })`,
                                  }))}
                                dataKey="value"
                                nameKey="name"
                                outerRadius="80%"
                                labelLine={false}
                                label={({ name, percent }) =>
                                  `${name} ${(percent * 100).toFixed(0)}%`
                                }
                              />

                              <ChartTooltip content={<ChartTooltipContent />} />
                            </PieChart>
                          </ResponsiveContainer>
                        </ChartContainer>
                      </CardContent>
                    </Card>
                  ) : (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">
                          Languages Used
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="h-[260px] flex items-center justify-center text-muted-foreground">
                        No files uploaded yet
                      </CardContent>
                    </Card>
                  )}
                </Link>
              </div>
            </CardContent>
            <CardHeader>
              <CardTitle className="text-lg">Project Completion Time</CardTitle>
              <CardDescription>
                Duration taken to complete each project (CreatedAt →
                CompletedAt)
              </CardDescription>
            </CardHeader>

            <CardContent className="h-[260px]">
              {durationsLoading ? (
                <div className="h-full flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin mr-2" />
                  <span className="text-sm text-muted-foreground">
                    Loading project durations...
                  </span>
                </div>
              ) : !projectDurations.length ? (
                <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                  No completed project durations to show.
                </div>
              ) : (
                <ChartContainer
                  config={{
                    duration: {
                      label: "Duration (days)",
                      color: "hsl(var(--chart-3))",
                    },
                  }}
                  className="w-full h-full"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      layout="vertical"
                      data={projectDurations}
                      margin={{ top: 10, right: 20, left: 40, bottom: 10 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />

                      <XAxis
                        type="number"
                        tick={{ fill: "var(--foreground)", fontSize: 11 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="projectTitle"
                        width={120}
                        tick={{ fill: "var(--foreground)", fontSize: 11 }}
                      />

                      <Tooltip
                        contentStyle={{
                          background: "var(--card)",
                          border: "1px solid var(--border)",
                          borderRadius: "8px",
                          color: "var(--foreground)",
                        }}
                      />

                      <Bar
                        dataKey="durationDays"
                        fill="hsl(var(--chart-3))"
                        radius={[0, 6, 6, 0]}
                        barSize={28}
                        animationDuration={800}
                        animationEasing="ease-in-out"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartContainer>
              )}
            </CardContent>
          </Card>

          <Card className="bg-white dark:bg-gray-800 border dark:border-gray-700">
            <CardHeader>
              <CardTitle className="text-gray-900 dark:text-gray-100">
                Recent Projects
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingProjects ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-24 bg-gray-200 animate-pulse rounded-md flex items-center justify-center text-gray-400"
                    >
                      Loading...
                    </div>
                  ))}
                </div>
              ) : projects.length === 0 ? (
                <p className="text-muted-foreground">
                  No projects created yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {projects.map((project, index) => (
                    <Card key={project.project_id ?? index}>
                      <CardHeader>
                        <CardTitle className="text-lg">
                          {project.name}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-gray-500">
                          Last edited: {project.createdAt.toLocaleString()}
                        </p>
                        <Link
                          href={{
                            pathname: "/open",
                            query: {
                              projectId: project.project_id, // ✅ pass the project id
                              filename: project.name, // (optional) also pass filename
                            },
                          }}
                        >
                          <Button variant="link" className="mt-2">
                            Open Project
                          </Button>
                        </Link>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function Dashboard() {
  return (
    <Suspense fallback={<div className="p-6">Loading dashboard...</div>}>
      <DashboardContent />
    </Suspense>
  );
}
