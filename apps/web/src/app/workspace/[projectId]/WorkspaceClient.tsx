/**
 * Phase 8: Projects & Portfolio
 * Workspace Client Component
 * Monaco Editor integration with file tree, tabs, and project actions
 * Enhanced with full file operations, validation UI, milestone tracking, and submission workflow
 */

'use client';

import { Badge } from '@atlas/ui';
import { Button } from '@atlas/ui';
import { Card } from '@atlas/ui';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@atlas/ui';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@atlas/ui';
import { Input } from '@atlas/ui';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@atlas/ui';
import {
  FileText, Folder, ChevronRight, ChevronDown, X, Plus, Save,
  Play, CheckCircle, AlertCircle, MoreVertical, Terminal,
  Github, Globe, Download, Upload, Settings, Search, Replace,
  Copy, Trash2, Edit2, RefreshCw, GitBranch, Zap,
  Loader2, AlertTriangle, Eye, Code, FilePlus,
  FolderPlus, FolderMinus, Move, Type
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useRef, useCallback } from 'react';

import AITeacherPanel from '@/components/AITeacherPanel';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useToast } from '@/hooks/use-toast';
import { usePyodide } from '@/hooks/usePyodide';
import { Domains } from '@/lib/domains';
import { cn } from '@/lib/utils';

// Dynamically import Monaco Editor to avoid SSR issues
const MonacoEditor = dynamic(() => import('@/components/MonacoEditor').then(mod => mod.MonacoEditor), {
  ssr: false,
  loading: () => <div className="flex-1 flex items-center justify-center">Loading editor...</div>,
});

interface WorkspaceData {
  learnerProject: {
    id: string;
    status: string;
    startedAt: string;
    lastActivityAt: string;
    completedAt?: string;
    submittedAt?: string;
    submissionCount: number;
    currentMilestoneId?: string;
  };
  project: {
    id: string;
    slug: string;
    title: string;
    description: string;
    domain: string;
    difficulty: string;
    estimatedHours: number;
    learningObjectives: string[];
    requirements: string[];
    completionCriteria: string[];
    validationRules: Record<string, any>;
    starterFiles: Record<string, any>;
    technologies: string[];
    prerequisites: string[];
    milestones: ProjectMilestone[];
  };
  files: WorkspaceFile[];
}

interface ProjectMilestone {
  id: string;
  title: string;
  description: string;
  requirements: string[];
  position: number;
  required: boolean;
  dueDate?: string;
  learnerStatus?: {
    completed: boolean;
    completedAt?: string;
    evidence?: string;
  };
}

interface WorkspaceFile {
  id: string;
  path: string;
  content: string;
  language: string;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
}

interface OpenTab {
  path: string;
  content: string;
  language: string;
  dirty: boolean;
}

interface FileTreeNode {
  name: string;
  path: string;
  type: 'file' | 'folder';
  children?: FileTreeNode[];
  expanded?: boolean;
  language?: string;
  content?: string;
  sizeBytes?: number;
}

interface WorkspaceClientProps {
  initialData: WorkspaceData;
}

export default function WorkspaceClient({ initialData }: WorkspaceClientProps) {
  const [data, setData] = useState(initialData);
  const [openTabs, setOpenTabs] = useState<OpenTab[]>([]);
  const [activeTabPath, setActiveTabPath] = useState<string | null>(null);
  const [fileTreeOpen, setFileTreeOpen] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeSidebarTab, setActiveSidebarTabState] = useState<'milestones' | 'console' | 'tests' | 'validation' | 'ai-teacher'>('milestones');
  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [validationResults, setValidationResults] = useState<any>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(['/']));
  const [showNewFileDialog, setShowNewFileDialog] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');
  const [newFileLanguage, setNewFileLanguage] = useState('text');
  const [showRenameDialog, setShowRenameDialog] = useState(false);
  const [renamePath, setRenamePath] = useState('');
  const [newName, setNewName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{path: string, line: number, content: string}>>([]);
  const [showSearch, setShowSearch] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [contextMenuFile, setContextMenuFile] = useState<string | null>(null);
  const [contextMenuPosition, setContextMenuPosition] = useState({ x: 0, y: 0 });
  const [showNewFolderDialog, setShowNewFolderDialog] = useState(false);
  const [newFolderPath, setNewFolderPath] = useState('');
  const router = useRouter();

  // Pyodide hook for Python execution
  const pyodide = usePyodide();

  // Toast notifications
  const { toast } = useToast();

  const setActiveSidebarTab = (value: string) => {
    setActiveSidebarTabState(value as 'milestones' | 'console' | 'tests' | 'validation');
  };

  const domainInfo = Domains[data.project.domain as keyof typeof Domains];
  const hasStarted = !!data.learnerProject;
  const progress = calculateProgress();
  const currentStatus = data.learnerProject?.status || 'not_started';

  // Handler for executing code in Monaco Editor
  const handleExecuteCode = useCallback(async (code: string, language: string): Promise<string> => {
    if (language === 'python') {
      // Initialize Pyodide if not ready
      if (!pyodide.isReady && !pyodide.isLoading) {
        pyodide.initialize();
        // Wait for initialization
        await new Promise<void>((resolve) => {
          const checkReady = setInterval(() => {
            if (pyodide.isReady) {
              clearInterval(checkReady);
              resolve();
            }
          }, 100);
        });
      }
      await pyodide.runCode(code);
      // Return the last outputs as a string
      return pyodide.outputs
        .filter(o => o.type === 'stdout' || o.type === 'stderr' || o.type === 'error')
        .map(o => o.content)
        .join('\n') || 'Execution completed (no output)';
    }
    // For other languages, return a message (server execution would be handled separately)
    return `Execution not yet supported for ${language} in browser. Use server API.`;
  }, [pyodide]);

  // Initialize tabs from files on mount
  useEffect(() => {
    if (data.files.length > 0 && openTabs.length === 0) {
      const initialTabs = data.files.map(f => ({
        path: f.path,
        content: f.content,
        language: f.language,
        dirty: false,
      }));
      setOpenTabs(initialTabs);
      setActiveTabPath(initialTabs[0]?.path || null);
    }
  }, [data.files, openTabs.length]);

  // Auto-save dirty tabs
  useEffect(() => {
    const dirtyTabs = openTabs.filter(t => t.dirty);
    if (dirtyTabs.length > 0) {
      const timer = setTimeout(() => {
        saveAllFiles();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [openTabs]);

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const modifier = isMac ? e.metaKey : e.ctrlKey;

      // Ignore shortcuts when typing in inputs, EXCEPT for search (Ctrl+P) and save (Ctrl+S)
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      const isSearchShortcut = modifier && (e.key === 'p' || e.key === '/');
      const isSaveShortcut = modifier && e.key === 's';
      if (isInput && !isSearchShortcut && !isSaveShortcut) return;

      if (modifier && e.key === 's') {
        e.preventDefault();
        saveAllFiles();
      } else if (modifier && e.key === 'p') {
        e.preventDefault();
        setShowSearch(true);
        // Explicitly focus search input after state update
        setTimeout(() => {
          if (searchInputRef.current) {
            searchInputRef.current.focus();
          }
        }, 0);
      } else if (modifier && e.key === 'n') {
        e.preventDefault();
        setShowNewFileDialog(true);
      } else if (modifier && e.shiftKey && e.key === 'N') {
        e.preventDefault();
        setShowNewFolderDialog(true);
      } else if (modifier && e.key === 'Enter') {
        e.preventDefault();
        if (activeSidebarTab === 'console') {
          // Run code in console - will be handled by Pyodide integration
        }
      } else if (e.key === '/') {
        if (modifier) {
          e.preventDefault();
          setShowSearch(true);
          setTimeout(() => {
            if (searchInputRef.current) {
              searchInputRef.current.focus();
            }
          }, 0);
        }
      } else if (e.key === 'Escape') {
        // Close dialogs and sidebars
        setShowNewFileDialog(false);
        setShowNewFolderDialog(false);
        setShowRenameDialog(false);
        setShowSearch(false);
        setSidebarOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSidebarTab, openTabs]);

  // Focus search input when search is opened via keyboard shortcut (fallback)
  useEffect(() => {
    if (showSearch && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [showSearch]);

  function calculateProgress() {
    const milestones = data.project.milestones;
    const requiredMilestones = milestones.filter(m => m.required);
    const completedRequired = requiredMilestones.filter(m => m.learnerStatus?.completed).length;
    return requiredMilestones.length > 0 ? Math.round((completedRequired / requiredMilestones.length) * 100) : 0;
  }

  function getLanguageFromPath(path: string): string {
    const ext = path.split('.').pop()?.toLowerCase();
    const map: Record<string, string> = {
      'js': 'javascript', 'jsx': 'javascript', 'ts': 'typescript', 'tsx': 'typescript',
      'py': 'python', 'sql': 'sql', 'html': 'html', 'htm': 'html', 'css': 'css',
      'json': 'json', 'md': 'markdown', 'txt': 'text', 'yaml': 'yaml', 'yml': 'yaml',
      'sh': 'bash', 'dockerfile': 'dockerfile',
    };
    return map[ext || ''] || 'text';
  }

  function buildFileTree(files: WorkspaceFile[]): FileTreeNode & { children: FileTreeNode[] } {
    const root: FileTreeNode & { children: FileTreeNode[] } = { name: '', path: '/', type: 'folder', children: [], expanded: true };

    for (const file of files) {
      const parts = file.path.split('/');
      let current: FileTreeNode & { children: FileTreeNode[] } = root;

      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        const isFile = i === parts.length - 1;
        const currentPath = '/' + parts.slice(0, i + 1).join('/');

        if (isFile) {
          current.children.push({
            name: part,
            path: currentPath,
            type: 'file',
            language: file.language,
            content: file.content,
            sizeBytes: file.sizeBytes,
          });
        } else {
          let folder = current.children.find(c => c.type === 'folder' && c.name === part);
          if (!folder) {
            folder = { name: part, path: currentPath, type: 'folder', children: [], expanded: expandedFolders.has(currentPath) };
            current.children.push(folder);
          }
          current = folder as FileTreeNode & { children: FileTreeNode[] };
        }
      }
    }

    return root;
  }

  function toggleFolder(path: string) {
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function openFile(file: FileTreeNode) {
    const existingTab = openTabs.find(t => t.path === file.path);
    if (existingTab) {
      setActiveTabPath(file.path);
    } else {
      const newTab: OpenTab = { path: file.path, content: file.content || '', language: file.language || 'text', dirty: false };
      setOpenTabs(prev => [...prev, newTab]);
      setActiveTabPath(file.path);
    }
  }

  function closeTab(path: string) {
    setOpenTabs(prev => {
      const next = prev.filter(t => t.path !== path);
      if (activeTabPath === path) {
        setActiveTabPath(next[next.length - 1]?.path || null);
      }
      return next;
    });
  }

  function updateTabContent(path: string, content: string) {
    setOpenTabs(prev => prev.map(t =>
      t.path === path ? { ...t, content, dirty: true } : t
    ));
  }

  async function saveAllFiles() {
    if (openTabs.filter(t => t.dirty).length === 0) return;

    setSaving(true);
    try {
      const dirtyTabs = openTabs.filter(t => t.dirty);
      for (const tab of dirtyTabs) {
        await fetch(`/api/projects/${data.project.id}/files`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: tab.path, content: tab.content, language: tab.language }),
        });
      }
      setOpenTabs(prev => prev.map(t => ({ ...t, dirty: false })));
    } catch (error) {
      console.error('Save failed:', error);
    } finally {
      setSaving(false);
    }
  }

  async function createFile(path: string) {
    const newFile = { path, content: '', language: getLanguageFromPath(path), dirty: true };
    setOpenTabs(prev => [...prev, newFile]);
    setActiveTabPath(path);

    // Create empty file on server
    await fetch(`/api/projects/${data.project.id}/files`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, content: '', language: getLanguageFromPath(path) }),
    });

    // Refresh file tree
    router.refresh();
  }

  function handleNewFileSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newFilePath.trim()) return;
    createFile(newFilePath.trim());
    setShowNewFileDialog(false);
    setNewFilePath('');
  }

  async function renameFile(oldPath: string) {
    const newPath = newName.trim();
    if (!newPath || newPath === oldPath) return;

    try {
      // Get file content
      const tab = openTabs.find(t => t.path === oldPath);
      const content = tab?.content || '';
      const language = tab?.language || getLanguageFromPath(newPath);

      // Create new file
      await fetch(`/api/projects/${data.project.id}/files`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: newPath, content, language }),
      });

      // Delete old file
      await fetch(`/api/projects/${data.project.id}/files?path=${encodeURIComponent(oldPath)}`, {
        method: 'DELETE',
      });

      // Update tabs
      setOpenTabs(prev => prev.map(t =>
        t.path === oldPath ? { ...t, path: newPath, language, dirty: true } : t
      ));
      if (activeTabPath === oldPath) {
        setActiveTabPath(newPath);
      }

      setShowRenameDialog(false);
      setRenamePath('');
      setNewName('');
      router.refresh();
    } catch (error) {
      console.error('Rename failed:', error);
    }
  }

  async function deleteFile(path: string) {
    if (!confirm(`Delete ${path}?`)) return;

    try {
      await fetch(`/api/projects/${data.project.id}/files?path=${encodeURIComponent(path)}`, {
        method: 'DELETE',
      });

      setOpenTabs(prev => {
        const next = prev.filter(t => t.path !== path);
        if (activeTabPath === path) {
          setActiveTabPath(next[next.length - 1]?.path || null);
        }
        return next;
      });

      router.refresh();
    } catch (error) {
      console.error('Delete failed:', error);
    }
  }

  async function createFolder() {
    setShowNewFolderDialog(true);
    setNewFolderPath('');
  }

  async function handleNewFolderSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderPath.trim()) return;

    const folderPath = newFolderPath.trim();
    // Create a placeholder file to create the folder structure
    const placeholderPath = folderPath.endsWith('/') ? folderPath + '.gitkeep' : folderPath + '/.gitkeep';
    await createFile(placeholderPath);

    setShowNewFolderDialog(false);
    setNewFolderPath('');
  }

  async function validateProject() {
    setValidating(true);
    setValidationResults(null);
    try {
      const files = openTabs.map(t => ({
        path: t.path,
        content: t.content,
        language: t.language,
        sizeBytes: Buffer.byteLength(t.content, 'utf8'),
      }));

      const response = await fetch(`/api/project-submissions/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          learnerProjectId: data.learnerProject.id,
          files,
          validationType: 'automated'
        }),
      });

      const result = await response.json();
      setValidationResults(result.validation);
      setActiveSidebarTab('validation');
      setSidebarOpen(true);
    } catch (error) {
      console.error('Validation failed:', error);
    } finally {
      setValidating(false);
    }
  }

  async function submitProject() {
    if (!confirm('Submit this project for review? All required milestones must be complete.')) return;

    try {
      // Save all dirty files first
      await saveAllFiles();

      const files = openTabs.map(t => ({
        path: t.path,
        content: t.content,
        language: t.language,
        sizeBytes: Buffer.byteLength(t.content, 'utf8'),
      }));

      const response = await fetch('/api/project-submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          learnerProjectId: data.learnerProject.id,
          files,
        }),
      });

      const result = await response.json();
      if (response.ok) {
        toast({ title: 'Project submitted successfully!', variant: 'success' });
        router.refresh();
      } else {
        toast({ title: 'Submission failed', description: result.error, variant: 'destructive' });
      }
    } catch (error) {
      toast({ title: 'Submission failed', description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive' });
    }
  }

  async function toggleMilestone(milestoneId: string, completed: boolean) {
    try {
      await fetch(`/api/projects/${data.project.id}/milestones`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ milestoneId, completed }),
      });

      // Refresh data
      router.refresh();
    } catch (error) {
      console.error('Failed to update milestone:', error);
      toast({ title: 'Failed to update milestone', description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive' });
    }
  }

  async function handleGitHubPush() {
    toast({ title: 'GitHub integration coming soon!', variant: 'info' });
  }

  async function handleDeployPreview() {
    toast({ title: 'Deploy preview coming soon!', variant: 'info' });
  }

  async function handleDownloadProject() {
    // Create a zip-like download of all files
    const content = openTabs.map(t => `// ${t.path}\n${t.content}`).join('\n\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.project.slug}-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleUploadFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (!files) return;

    for (const file of Array.from(files)) {
      const content = await file.text();
      const path = file.webkitRelativePath || file.name;
      const language = getLanguageFromPath(path);

      await fetch(`/api/projects/${data.project.id}/files`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, content, language }),
      });
    }
    router.refresh();
    event.target.value = '';
  }

  function performSearch() {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const results: Array<{path: string, line: number, content: string}> = [];
    openTabs.forEach(tab => {
      const lines = tab.content.split('\n');
      lines.forEach((line, index) => {
        if (line.toLowerCase().includes(searchQuery.toLowerCase())) {
          results.push({ path: tab.path, line: index + 1, content: line.trim() });
        }
      });
    });
    setSearchResults(results);
  }

  function goToSearchResult(result: {path: string, line: number, content: string}) {
    openFile({ path: result.path, type: 'file', name: result.path.split('/').pop() || '', language: 'text', content: '' });
    // Monaco editor will need to handle line navigation
    setShowSearch(false);
    setSearchQuery('');
    setSearchResults([]);
  }

  const fileTree = buildFileTree(data.files);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'not_started': return 'gray';
      case 'in_progress': return 'blue';
      case 'submitted': return 'yellow';
      case 'under_review': return 'yellow';
      case 'changes_requested': return 'orange';
      case 'approved': return 'green';
      case 'completed': return 'green';
      case 'abandoned': return 'red';
      default: return 'gray';
    }
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      'not_started': 'Not Started',
      'in_progress': 'In Progress',
      'submitted': 'Submitted',
      'under_review': 'Under Review',
      'changes_requested': 'Changes Requested',
      'approved': 'Approved',
      'completed': 'Completed',
      'abandoned': 'Abandoned',
    };
    return labels[status] || status;
  };

  const languageOptions = [
    { value: 'javascript', label: 'JavaScript' },
    { value: 'typescript', label: 'TypeScript' },
    { value: 'python', label: 'Python' },
    { value: 'sql', label: 'SQL' },
    { value: 'html', label: 'HTML' },
    { value: 'css', label: 'CSS' },
    { value: 'json', label: 'JSON' },
    { value: 'markdown', label: 'Markdown' },
    { value: 'yaml', label: 'YAML' },
    { value: 'bash', label: 'Bash' },
    { value: 'dockerfile', label: 'Dockerfile' },
    { value: 'plaintext', label: 'Plain Text' },
  ];


  const handleFileContextMenu = (file: FileTreeNode, event: React.MouseEvent) => {
    event.preventDefault();
    setContextMenuFile(file.path);
    setContextMenuPosition({ x: event.clientX, y: event.clientY });
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50 dark:bg-gray-900">
      {/* Top Bar */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
        <div className="flex items-center justify-between h-12 px-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => setFileTreeOpen(!fileTreeOpen)} className="lg:hidden">
              <Folder className="w-5 h-5" />
            </Button>

            <Link href={`/projects/${data.project.id}`} className="flex items-center gap-2">
              <svg className="w-5 h-5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span className="font-medium text-gray-900 dark:text-white truncate max-w-[200px]">{data.project.title}</span>
            </Link>

            <div className="flex items-center gap-2 ml-4 border-l border-gray-200 dark:border-gray-700 pl-4">
              {domainInfo && (
                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium"
                  style={{ backgroundColor: `${domainInfo.color}15`, color: domainInfo.color }}>
                  {domainInfo.icon} {domainInfo.name}
                </span>
              )}
              <Badge variant={getStatusColor(currentStatus)} className="text-xs">
                {getStatusLabel(currentStatus)}
              </Badge>
              <Badge variant={data.project.difficulty === 'beginner' ? 'green' : data.project.difficulty === 'intermediate' ? 'yellow' : 'red'} className="text-xs">
                {data.project.difficulty}
              </Badge>
              <div className="w-24">
                <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
              <span className="text-xs text-gray-500 dark:text-gray-400">{progress}%</span>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex-1 flex items-center justify-center overflow-x-auto px-4">
            <div className="flex items-center bg-gray-100 dark:bg-gray-800 rounded-lg">
              {openTabs.map((tab, index) => (
                <button
                  key={tab.path}
                  onClick={() => setActiveTabPath(tab.path)}
                  className={cn(
                    'flex items-center gap-2 px-3 py-1.5 text-sm relative',
                    activeTabPath === tab.path
                      ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  )}
                >
                  <span className={cn(
                    'flex items-center gap-1',
                    tab.language === 'python' && 'text-yellow-500',
                    tab.language === 'javascript' && 'text-yellow-600',
                    tab.language === 'typescript' && 'text-blue-600',
                    tab.language === 'sql' && 'text-orange-500',
                  )}>
                    {getFileIcon(tab.language)}
                    <span className="truncate max-w-[150px]">{tab.path.split('/').pop()}</span>
                  </span>
                  {tab.dirty && <span className="w-1.5 h-1.5 bg-yellow-500 rounded-full" />}
                  <button
                    onClick={(e) => { e.stopPropagation(); closeTab(tab.path); }}
                    className="ml-1 p-0.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-xs leading-none"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </button>
              ))}
              {openTabs.length === 0 && (
                <span className="px-3 py-1.5 text-sm text-gray-400 dark:text-gray-500">No files open</span>
              )}
              <button
                onClick={() => setShowNewFileDialog(true)}
                className="p-2 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-r-lg text-gray-500 dark:text-gray-400"
                title="New File"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="flex items-center gap-2 px-4">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                type="text"
                placeholder="Search in files..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); performSearch(); }}
                className="w-64 pl-8 pr-8"
                onFocus={() => setShowSearch(true)}
                ref={searchInputRef}
              />
              {searchQuery && (
                <button
                  onClick={() => { setSearchQuery(''); setSearchResults([]); }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Search Results Dropdown */}
            {showSearch && searchResults.length > 0 && (
              <div className="absolute right-0 top-full mt-1 w-96 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-50 max-h-64 overflow-y-auto">
                {searchResults.slice(0, 20).map((result, index) => (
                  <button
                    key={index}
                    onClick={() => goToSearchResult(result)}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700 border-b border-gray-100 dark:border-gray-700 last:border-0"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-400 font-mono">{result.path}</span>
                      <span className="text-xs text-gray-500">:{result.line}</span>
                    </div>
                    <div className="text-xs text-gray-500 truncate ml-6">{result.content}</div>
                  </button>
                ))}
                {searchResults.length > 20 && (
                  <div className="px-3 py-2 text-xs text-gray-500 text-center">
                    +{searchResults.length - 20} more results
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pr-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="More options">
                  <MoreVertical className="w-5 h-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={saveAllFiles} disabled={saving || openTabs.filter(t => t.dirty).length === 0}>
                  <Save className="w-4 h-4 mr-2" /> Save All {saving ? '(Saving...)' : ''}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={validateProject} disabled={validating}>
                  <CheckCircle className="w-4 h-4 mr-2" /> Validate {validating ? '(Running...)' : ''}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={submitProject} disabled={currentStatus !== 'in_progress' && currentStatus !== 'changes_requested'}>
                  <Play className="w-4 h-4 mr-2" /> Submit for Review
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleGitHubPush}>
                  <Github className="w-4 h-4 mr-2" /> Push to GitHub
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleDeployPreview}>
                  <Globe className="w-4 h-4 mr-2" /> Deploy Preview
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleDownloadProject}>
                  <Download className="w-4 h-4 mr-2" /> Download Project
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Upload className="w-4 h-4 mr-2" /> Upload Files
                  <input
                    type="file"
                    multiple
                    onChange={handleUploadFiles}
                    className="hidden"
                    id="file-upload"
                    ref={(el) => {
                      if (el) el.click();
                    }}
                  />
                  <label htmlFor="file-upload" className="cursor-pointer">Choose files</label>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem>
                  <Settings className="w-4 h-4 mr-2" /> Workspace Settings
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(!sidebarOpen)} className="h-9 w-9 lg:hidden">
              <Terminal className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </header>

      {/* New File Dialog */}
      <Dialog open={showNewFileDialog} onOpenChange={setShowNewFileDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Create New File</DialogTitle>
            <DialogDescription>Enter the file path relative to the project root</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleNewFileSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="file-path" className="text-right text-sm font-medium">Path</label>
                <div className="col-span-3 flex items-center gap-2">
                  <Input
                    id="file-path"
                    value={newFilePath}
                    onChange={(e) => setNewFilePath(e.target.value)}
                    placeholder="src/components/MyComponent.tsx"
                    className="flex-1 font-mono text-sm"
                    autoFocus
                  />
                </div>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="file-language" className="text-right text-sm font-medium">Language</label>
                <div className="col-span-3">
                  <select
                    id="file-language"
                    value={newFileLanguage}
                    onChange={(e) => setNewFileLanguage(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  >
                    {languageOptions.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowNewFileDialog(false)}>Cancel</Button>
              <Button type="submit" disabled={!newFilePath.trim()}>Create File</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Folder Dialog */}
      <Dialog open={showNewFolderDialog} onOpenChange={setShowNewFolderDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Create New Folder</DialogTitle>
            <DialogDescription>Enter the folder path relative to the project root (e.g., src/components)</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleNewFolderSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="folder-path" className="text-right text-sm font-medium">Path</label>
                <div className="col-span-3 flex items-center gap-2">
                  <Input
                    id="folder-path"
                    value={newFolderPath}
                    onChange={(e) => setNewFolderPath(e.target.value)}
                    placeholder="src/components"
                    className="flex-1 font-mono text-sm"
                    autoFocus
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowNewFolderDialog(false)}>Cancel</Button>
              <Button type="submit" disabled={!newFolderPath.trim()}>Create Folder</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename Dialog */}
      <Dialog open={showRenameDialog} onOpenChange={setShowRenameDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Rename File</DialogTitle>
            <DialogDescription>Enter the new file path</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); renameFile(renamePath); }}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="new-name" className="text-right text-sm font-medium">New Path</label>
                <div className="col-span-3">
                  <Input
                    id="new-name"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="new/path/to/file.ts"
                    className="font-mono text-sm"
                    autoFocus
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowRenameDialog(false)}>Cancel</Button>
              <Button type="submit" disabled={!newName.trim() || newName === renamePath}>Rename</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Main Workspace */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* File Tree Sidebar */}
        <aside className={cn(
          'bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex-shrink-0 transition-all duration-200',
          fileTreeOpen ? 'w-64' : 'w-0 overflow-hidden'
        )}>
          <div className="h-full flex flex-col">
            <div className="p-3 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Files</h3>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowNewFileDialog(true)} title="New File">
                    <FilePlus className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={createFolder} title="New Folder">
                    <FolderPlus className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={saveAllFiles} disabled={saving} title="Save All">
                    <Save className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={validateProject} disabled={validating} title="Validate">
                    <CheckCircle className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => router.refresh()} title="Refresh">
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              <FileTreeNode
                node={fileTree}
                level={0}
                onFileClick={openFile}
                onFileContextMenu={handleFileContextMenu}
                activePath={activeTabPath}
                expandedFolders={expandedFolders}
                onToggleFolder={toggleFolder}
              />
            </div>
          </div>
        </aside>

        {/* Editor Area */}
        <div className="flex-1 flex flex-col min-w-0 relative">
          {activeTabPath ? (
            <>
              <ErrorBoundary
                fallback={
                  <div className="flex-1 flex items-center justify-center bg-gray-100 dark:bg-gray-800">
                    <div className="text-center text-gray-500 dark:text-gray-400 p-4">
                      <AlertCircle className="w-16 h-16 mx-auto mb-4 opacity-50 text-destructive" />
                      <p className="text-lg">Editor Error</p>
                      <p className="text-sm mt-1">Something went wrong loading the editor. Please refresh the page.</p>
                    </div>
                  </div>
                }
              >
                <MonacoEditor
                  path={activeTabPath}
                  language={openTabs.find(t => t.path === activeTabPath)?.language || 'text'}
                  value={openTabs.find(t => t.path === activeTabPath)?.content || ''}
                  onChange={(content) => updateTabContent(activeTabPath!, content)}
                  theme="vs-dark"
                  height="calc(100% - 200px)"
                  onExecute={handleExecuteCode}
                />
              </ErrorBoundary>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center bg-gray-100 dark:bg-gray-800">
              <div className="text-center text-gray-500 dark:text-gray-400">
                <FileText className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <p className="text-lg">No file open</p>
                <p className="text-sm mt-1">Select a file from the explorer or create a new one</p>
              </div>
            </div>
          )}

          {/* Bottom Panel */}
          <div className={cn(
            'bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 transition-all duration-200',
            sidebarOpen ? 'h-64' : 'h-0 overflow-hidden'
          )}>
            <div className="h-full flex flex-col">
              <div className="flex items-center justify-between p-2 border-b border-gray-200 dark:border-gray-700">
                <Tabs value={activeSidebarTab} onValueChange={setActiveSidebarTab} className="mr-4">
                  <TabsList>
                    <TabsTrigger value="milestones">Milestones</TabsTrigger>
                    <TabsTrigger value="console">Console</TabsTrigger>
                    <TabsTrigger value="tests">Tests</TabsTrigger>
                    <TabsTrigger value="validation">Validation</TabsTrigger>
                    <TabsTrigger value="ai-teacher">AI Teacher</TabsTrigger>
                  </TabsList>
                </Tabs>
                <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)} className="h-7 w-7">
                  <X className="w-4 h-4" />
                </Button>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                {activeSidebarTab === 'milestones' && (
                  <MilestonesPanel
                    milestones={data.project.milestones}
                    onToggle={toggleMilestone}
                  />
                )}
                {activeSidebarTab === 'console' && (
                  <ConsolePanel pyodide={pyodide} />
                )}
                {activeSidebarTab === 'tests' && (
                  <TestsPanel validationResults={validationResults} />
                )}
                {activeSidebarTab === 'validation' && (
                  <ValidationPanel validationResults={validationResults} validating={validating} onValidate={validateProject} />
                )}
                {activeSidebarTab === 'ai-teacher' && (
                  <AITeacherPanel
                    projectId={data.project.id}
                    learnerProjectId={data.learnerProject.id}
                    projectTitle={data.project.title}
                    projectDescription={data.project.description}
                    currentFile={activeTabPath ? openTabs.find(t => t.path === activeTabPath) : null}
                    openTabs={openTabs}
                    milestones={data.project.milestones.map(m => ({
                      id: m.id,
                      title: m.title,
                      description: m.description,
                      requirements: m.requirements,
                      completed: m.learnerStatus?.completed || false,
                    }))}
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar (Responsive) */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute right-0 top-0 bottom-0 w-80 bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 shadow-xl">
              <div className="h-full flex flex-col">
                <div className="p-3 border-b border-gray-200 dark:border-gray-700 flex justify-between">
                  <Tabs value={activeSidebarTab} onValueChange={setActiveSidebarTab} className="flex-1">
                    <TabsList className="grid w-full grid-cols-5">
                      <TabsTrigger value="milestones" className="text-xs py-1">Milestones</TabsTrigger>
                      <TabsTrigger value="console" className="text-xs py-1">Console</TabsTrigger>
                      <TabsTrigger value="tests" className="text-xs py-1">Tests</TabsTrigger>
                      <TabsTrigger value="validation" className="text-xs py-1">Validate</TabsTrigger>
                      <TabsTrigger value="ai-teacher" className="text-xs py-1">AI Teacher</TabsTrigger>
                    </TabsList>
                  </Tabs>
                  <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)} className="h-7 w-7">
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <div className="flex-1 overflow-y-auto p-4">
                  {activeSidebarTab === 'milestones' && (
                    <MilestonesPanel
                      milestones={data.project.milestones}
                      onToggle={toggleMilestone}
                    />
                  )}
                  {activeSidebarTab === 'console' && <ConsolePanel pyodide={pyodide} />}
                  {activeSidebarTab === 'tests' && <TestsPanel validationResults={validationResults} />}
                  {activeSidebarTab === 'validation' && (
                    <ValidationPanel validationResults={validationResults} validating={validating} onValidate={validateProject} />
                  )}
                  {activeSidebarTab === 'ai-teacher' && (
                    <AITeacherPanel
                      projectId={data.project.id}
                      learnerProjectId={data.learnerProject.id}
                      projectTitle={data.project.title}
                      projectDescription={data.project.description}
                      currentFile={activeTabPath ? openTabs.find(t => t.path === activeTabPath) : null}
                      openTabs={openTabs}
                      milestones={data.project.milestones.map(m => ({
                        id: m.id,
                        title: m.title,
                        description: m.description,
                        requirements: m.requirements,
                        completed: m.learnerStatus?.completed || false,
                      }))}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Context Menu for File Tree */}
      {contextMenuFile && (
        <div
          className="fixed z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg py-1 min-w-[160px]"
          style={{ left: contextMenuPosition.x, top: contextMenuPosition.y }}
          onClick={() => setContextMenuFile(null)}
        >
          <button
            onClick={(e) => { e.stopPropagation(); setRenamePath(contextMenuFile || ''); setNewName(contextMenuFile || ''); setShowRenameDialog(true); setContextMenuFile(null); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            <Edit2 className="w-4 h-4" />
            Rename
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); deleteFile(contextMenuFile || ''); setContextMenuFile(null); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
        </div>
      )}
    </div>
  );
}


// File Tree Components
interface FileTreeNodeProps {
  node: FileTreeNode;
  level: number;
  onFileClick: (file: FileTreeNode) => void;
  onFileContextMenu?: (file: FileTreeNode, event: React.MouseEvent) => void;
  activePath: string | null;
  expandedFolders: Set<string>;
  onToggleFolder: (path: string) => void;
}

function FileTreeNode({ node, level, onFileClick, onFileContextMenu, activePath, expandedFolders, onToggleFolder }: FileTreeNodeProps) {
  if (node.type === 'file') {
    const isActive = activePath === node.path;
    return (
      <button
        onClick={() => onFileClick(node)}
        onContextMenu={(e) => onFileContextMenu?.(node, e)}
        className={cn(
          'w-full flex items-center gap-2 px-2 py-1.5 text-sm rounded hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors',
          isActive && 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-medium'
        )}
        style={{ paddingLeft: `${12 + level * 16}px` }}
      >
        {getFileIcon(node.language)}
        <span className="truncate">{node.name}</span>
      </button>
    );
  }

  const isExpanded = expandedFolders.has(node.path);
  const hasChildren = node.children && node.children.length > 0;

  return (
    <div style={{ paddingLeft: `${12 + level * 16}px` }}>
      <button
        onClick={() => hasChildren && onToggleFolder(node.path)}
        onContextMenu={(e) => onFileContextMenu?.(node, e)}
        className="w-full flex items-center gap-2 px-2 py-1 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white rounded"
      >
        {hasChildren ? (
          <ChevronRight className={cn('w-4 h-4 text-gray-400 transition-transform', isExpanded && 'rotate-90')} />
        ) : (
          <span className="w-4" />
        )}
        <Folder className="w-4 h-4" />
        <span className="font-medium truncate">{node.name || 'Root'}</span>
      </button>
      {hasChildren && isExpanded && (
        <div>
          {node.children!.map((child: FileTreeNode) => (
            <FileTreeNode
              key={child.path}
              node={child}
              level={level + 1}
              onFileClick={onFileClick}
              onFileContextMenu={onFileContextMenu}
              activePath={activePath}
              expandedFolders={expandedFolders}
              onToggleFolder={onToggleFolder}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function getFileIcon(language?: string) {
  const icons: Record<string, React.ReactNode> = {
    python: <span className="text-yellow-500">🐍</span>,
    javascript: <span className="text-yellow-600">{'{}'}</span>,
    typescript: <span className="text-blue-600">{'TS'}</span>,
    sql: <span className="text-orange-500">🗄️</span>,
    html: <span className="text-orange-600">{'<>'}</span>,
    css: <span className="text-blue-500">{'{}'}</span>,
    json: <span className="text-green-500">{'{}'}</span>,
    markdown: <span className="text-gray-500">{'MD'}</span>,
    text: <FileText className="w-4 h-4 text-gray-400" />,
  };
  return icons[language || 'text'] || <FileText className="w-4 h-4 text-gray-400" />;
}

// Milestones Panel
function MilestonesPanel({ milestones, onToggle }: { milestones: ProjectMilestone[]; onToggle: (id: string, completed: boolean) => void }) {
  const requiredMilestones = milestones.filter(m => m.required);
  const completedRequired = requiredMilestones.filter(m => m.learnerStatus?.completed).length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-4">
        <h4 className="font-medium text-gray-900 dark:text-white">Project Milestones</h4>
        <div className="text-sm text-gray-500 dark:text-gray-400">
          {completedRequired} / {requiredMilestones.length} required
        </div>
      </div>
      {milestones.length > 0 ? (
        milestones.map((milestone, index) => (
          <div key={milestone.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-3">
            <div className="flex items-start gap-3">
              <button
                onClick={() => onToggle(milestone.id, !milestone.learnerStatus?.completed)}
                className={cn(
                  'mt-0.5 flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors',
                  milestone.learnerStatus?.completed
                    ? 'bg-green-500 border-green-500 text-white'
                    : milestone.required
                      ? 'border-blue-500 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20'
                      : 'border-gray-300 dark:border-gray-600 text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'
                )}
              >
                {milestone.learnerStatus?.completed && (
                  <CheckCircle className="w-3 h-3" />
                )}
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-900 dark:text-white">{milestone.title}</span>
                  {milestone.required && <Badge variant="blue" className="text-xs">Required</Badge>}
                  {!milestone.required && <Badge variant="gray" className="text-xs">Optional</Badge>}
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{milestone.description}</p>
                {milestone.requirements.length > 0 && (
                  <ul className="mt-2 ml-4 space-y-1 text-sm text-gray-600 dark:text-gray-400">
                    {milestone.requirements.map((req, i) => (
                      <li key={i} className="flex items-center gap-1">
                        <span className={cn('w-3 h-3 rounded border flex-shrink-0', milestone.learnerStatus?.completed ? 'bg-green-500 border-green-500' : 'border-gray-300 dark:border-gray-600')}></span>
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {milestone.learnerStatus?.evidence && (
                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 p-2 rounded">
                    Evidence: {milestone.learnerStatus.evidence}
                  </p>
                )}
              </div>
            </div>
          </div>
        ))
      ) : (
        <p className="text-gray-500 dark:text-gray-400 text-center py-8">No milestones defined</p>
      )}
    </div>
  );
}

// Console Panel - Real Pyodide-powered Python REPL
function ConsolePanel({ pyodide }: { pyodide: ReturnType<typeof usePyodide> }) {
  const [inputValue, setInputValue] = useState('');
  const [inputHistory, setInputHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Initialize Pyodide when console tab is opened
    if (!pyodide.isReady && !pyodide.isLoading) {
      pyodide.initialize();
    }
    // Focus input
    inputRef.current?.focus();
  }, [pyodide]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = inputValue.trim();
    if (!code) return;

    // Add to history
    setInputHistory(prev => [...prev, code]);
    setHistoryIndex(inputHistory.length);

    // Run code
    pyodide.runCode(code);
    setInputValue('');

    // Focus input again
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (historyIndex > 0) {
        setHistoryIndex(prev => prev - 1);
        setInputValue(inputHistory[historyIndex - 1]);
      } else if (historyIndex === -1 && inputHistory.length > 0) {
        setHistoryIndex(inputHistory.length - 1);
        setInputValue(inputHistory[inputHistory.length - 1]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex < inputHistory.length - 1) {
        setHistoryIndex(prev => prev + 1);
        setInputValue(inputHistory[historyIndex + 1]);
      } else {
        setHistoryIndex(-1);
        setInputValue('');
      }
    } else if (e.key === 'Escape') {
      setInputValue('');
      setHistoryIndex(-1);
    }
  };

  const handleClear = () => {
    pyodide.clearOutputs();
  };

  return (
    <div className="bg-gray-900 rounded p-4 font-mono text-sm h-full overflow-y-auto flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-gray-500">
          <span>$</span>
          <span>Atlas Workspace Console</span>
          {pyodide.isLoading && <span className="text-xs text-blue-400 animate-pulse">Initializing Pyodide...</span>}
          {pyodide.error && <span className="text-xs text-red-400">Error: {pyodide.error}</span>}
          {pyodide.isReady && <span className="text-xs text-green-400">Ready</span>}
        </div>
        <Button variant="ghost" size="icon" onClick={handleClear} disabled={pyodide.outputs.length === 0} title="Clear console">
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>

      {/* Output Area */}
      <div className="flex-1 overflow-y-auto mb-4 space-y-1 min-h-[200px]">
        {pyodide.outputs.length === 0 && (
          <div className="flex items-center gap-2 text-gray-500">
            <span className="text-gray-500">$</span>
            <span>Pyodide console ready. Type Python code below.</span>
          </div>
        )}
        {pyodide.outputs.map((output) => (
          <div key={output.id} className="flex items-start gap-2">
            <span className="text-gray-500 flex-shrink-0">$</span>
            <span className={cn(
              'whitespace-pre-wrap break-all',
              output.type === 'stdout' && 'text-green-300',
              output.type === 'stderr' && 'text-red-300',
              output.type === 'error' && 'text-red-400',
              output.type === 'info' && 'text-blue-400'
            )}>
              {output.content}
            </span>
          </div>
        ))}
      </div>

      {/* Input Area */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <span className="text-gray-500 flex-shrink-0">$</span>
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={pyodide.isLoading}
          placeholder={pyodide.isLoading ? 'Waiting for Pyodide to initialize...' : 'Enter Python code...'}
          className="flex-1 bg-gray-800 border border-gray-700 rounded px-3 py-2 text-white font-mono text-sm outline-none focus:border-blue-500 disabled:opacity-50"
          autoComplete="off"
          spellCheck={false}
        />
        <Button
          type="submit"
          disabled={pyodide.isLoading || !inputValue.trim()}
          size="sm"
          className="h-8"
        >
          <Play className="w-4 h-4" />
        </Button>
      </form>

      {/* Help Text */}
      <div className="mt-3 text-xs text-gray-500">
        <kbd className="px-1.5 py-0.5 bg-gray-800 rounded border border-gray-700">↑/↓</kbd> History &nbsp;
        <kbd className="px-1.5 py-0.5 bg-gray-800 rounded border border-gray-700">Esc</kbd> Clear &nbsp;
        <kbd className="px-1.5 py-0.5 bg-gray-800 rounded border border-gray-700">Enter</kbd> Execute
      </div>
    </div>
  );
}

// Tests Panel
function TestsPanel({ validationResults }: { validationResults: any }) {
  if (!validationResults) {
    return (
      <div className="text-center py-8 text-gray-500 dark:text-gray-400">
        <CheckCircle className="w-12 h-12 mx-auto mb-4 opacity-50" />
        <p>Run validation to see test results</p>
        <p className="text-sm mt-1">Click Validate in the menu to check your project</p>
      </div>
    );
  }

  const passed = validationResults.checks?.filter((c: any) => c.passed).length || 0;
  const total = validationResults.checks?.length || 0;
  const failed = validationResults.checks?.filter((c: any) => !c.passed && c.severity === 'error').length || 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-gray-900 dark:text-white">Validation Results</h4>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-green-600 dark:text-green-400">✓ {passed}</span>
          <span className="text-red-600 dark:text-red-400">✗ {failed}</span>
          <span className="text-gray-500 dark:text-gray-400">/ {total}</span>
        </div>
      </div>
      {validationResults.checks?.map((check: any, index: number) => (
        <div key={index} className="border border-gray-200 dark:border-gray-700 rounded-lg p-3">
          <div className="flex items-center gap-2">
            {check.passed ? (
              <CheckCircle className="w-5 h-5 text-green-500" />
            ) : check.severity === 'error' ? (
              <AlertCircle className="w-5 h-5 text-red-500" />
            ) : (
              <AlertCircle className="w-5 h-5 text-yellow-500" />
            )}
            <span className="font-medium text-gray-900 dark:text-white">{check.name}</span>
            <Badge variant={check.severity === 'error' ? 'red' : check.severity === 'warning' ? 'yellow' : 'green'} className="text-xs">
              {check.severity}
            </Badge>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 ml-7">{check.description}</p>
          {check.details && (
            <p className="text-xs text-red-500 dark:text-red-400 mt-1 ml-7 font-mono">{check.details}</p>
          )}
        </div>
      ))}
    </div>
  );
}

// Validation Panel
function ValidationPanel({ validationResults, validating, onValidate }: { validationResults: any; validating: boolean; onValidate: () => void }) {
  if (!validationResults) {
    return (
      <div className="text-center py-8 text-gray-500 dark:text-gray-400">
        <CheckCircle className="w-12 h-12 mx-auto mb-4 opacity-50" />
        <p>No validation run yet</p>
        <p className="text-sm mt-1">Click Validate to check your project against requirements</p>
        <Button onClick={onValidate} disabled={validating} className="mt-4">
          {validating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : ''} Run Validation
        </Button>
      </div>
    );
  }

  const passed = validationResults.checks?.filter((c: any) => c.passed).length || 0;
  const total = validationResults.checks?.length || 0;
  const failed = validationResults.checks?.filter((c: any) => !c.passed && c.severity === 'error').length || 0;
  const warnings = validationResults.checks?.filter((c: any) => !c.passed && c.severity === 'warning').length || 0;
  const isValid = validationResults.valid === true;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-gray-900 dark:text-white">Validation Results</h4>
        <div className="flex items-center gap-3">
          <Badge variant={isValid ? 'green' : 'red'} className="text-sm">
            {isValid ? 'PASSED' : 'FAILED'}
          </Badge>
          <Button onClick={onValidate} disabled={validating} size="sm">
            {validating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <RefreshCw className="w-4 h-4 mr-2" />} Re-run
          </Button>
        </div>
      </div>
      <div className="flex items-center gap-4 text-sm">
        <span className="text-green-600 dark:text-green-400">✓ {passed}</span>
        <span className="text-red-600 dark:text-red-400">✗ {failed}</span>
        <span className="text-yellow-600 dark:text-yellow-400">⚠ {warnings}</span>
        <span className="text-gray-500 dark:text-gray-400">/ {total}</span>
      </div>
      <div className="space-y-2 max-h-64 overflow-y-auto">
        {validationResults.checks?.map((check: any, index: number) => (
          <div key={index} className="border border-gray-200 dark:border-gray-700 rounded-lg p-3">
            <div className="flex items-center gap-2">
              {check.passed ? (
                <CheckCircle className="w-5 h-5 text-green-500" />
              ) : check.severity === 'error' ? (
                <AlertCircle className="w-5 h-5 text-red-500" />
              ) : (
                <AlertCircle className="w-5 h-5 text-yellow-500" />
              )}
              <span className="font-medium text-gray-900 dark:text-white">{check.name}</span>
              <Badge variant={check.severity === 'error' ? 'red' : check.severity === 'warning' ? 'yellow' : 'green'} className="text-xs">
                {check.severity}
              </Badge>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 ml-7">{check.description}</p>
            {check.details && (
              <p className="text-xs text-red-500 dark:text-red-400 mt-1 ml-7 font-mono">{check.details}</p>
            )}
            {check.rule && (
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 ml-7 font-mono">Rule: {JSON.stringify(check.rule)}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}