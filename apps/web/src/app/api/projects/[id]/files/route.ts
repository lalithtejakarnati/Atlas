/**
 * Phase 8: Projects & Portfolio
 * GET /api/projects/[id]/files - List files in learner's project workspace
 * POST /api/projects/[id]/files - Create/update file in learner's project workspace
 * PATCH /api/projects/[id]/files - Update file content
 * DELETE /api/projects/[id]/files - Delete file
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id } = await params;

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify learner project exists and belongs to user
    const { data: learnerProject, error: lpError } = await supabase
      .from('learner_projects')
      .select('id')
      .eq('user_id', user.id)
      .eq('project_id', id)
      .single();

    if (lpError || !learnerProject) {
      return NextResponse.json({ error: 'Project not started' }, { status: 404 });
    }

    // Get files for this learner project
    const { data: files, error } = await supabase
      .from('project_files')
      .select('id, path, content, language, size_bytes, created_at, updated_at')
      .eq('learner_project_id', learnerProject.id)
      .order('path', { ascending: true });

    if (error) {
      console.error('Error fetching project files:', error);
      return NextResponse.json({ error: 'Failed to fetch files' }, { status: 500 });
    }

    return NextResponse.json({ files: files || [] });
  } catch (error) {
    console.error('GET /api/projects/[id]/files error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id } = await params;

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify learner project exists and belongs to user
    const { data: learnerProject, error: lpError } = await supabase
      .from('learner_projects')
      .select('id, status')
      .eq('user_id', user.id)
      .eq('project_id', id)
      .single();

    if (lpError || !learnerProject) {
      return NextResponse.json({ error: 'Project not started' }, { status: 404 });
    }

    // Check if project allows file modifications
    if (['completed', 'abandoned', 'approved'].includes(learnerProject.status)) {
      return NextResponse.json({ error: 'Cannot modify files in completed project' }, { status: 403 });
    }

    const body = await request.json();
    const { path, content, language } = body;

    if (!path || typeof path !== 'string') {
      return NextResponse.json({ error: 'File path is required' }, { status: 400 });
    }

    // Validate path - prevent directory traversal
    if (path.includes('..') || path.startsWith('/') || path.includes('\\')) {
      return NextResponse.json({ error: 'Invalid file path' }, { status: 400 });
    }

    const fileContent = content || '';
    const fileLanguage = language || detectLanguage(path);
    const sizeBytes = Buffer.byteLength(fileContent, 'utf8');

    // Upsert file
    const { data: file, error } = await supabase
      .from('project_files')
      .upsert({
        learner_project_id: learnerProject.id,
        user_id: user.id,
        project_id: id,
        path,
        content: fileContent,
        language: fileLanguage,
        size_bytes: sizeBytes,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'learner_project_id,path',
      })
      .select()
      .single();

    if (error) {
      console.error('Error upserting file:', error);
      return NextResponse.json({ error: 'Failed to save file' }, { status: 500 });
    }

    // Update learner project last_activity_at
    await supabase
      .from('learner_projects')
      .update({ last_activity_at: new Date().toISOString() })
      .eq('id', learnerProject.id);

    return NextResponse.json({ file }, { status: 201 });
  } catch (error) {
    console.error('POST /api/projects/[id]/files error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id } = await params;

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify learner project exists and belongs to user
    const { data: learnerProject, error: lpError } = await supabase
      .from('learner_projects')
      .select('id, status')
      .eq('user_id', user.id)
      .eq('project_id', id)
      .single();

    if (lpError || !learnerProject) {
      return NextResponse.json({ error: 'Project not started' }, { status: 404 });
    }

    if (['completed', 'abandoned', 'approved'].includes(learnerProject.status)) {
      return NextResponse.json({ error: 'Cannot modify files in completed project' }, { status: 403 });
    }

    const body = await request.json();
    const { path, content, language } = body;

    if (!path || typeof path !== 'string') {
      return NextResponse.json({ error: 'File path is required' }, { status: 400 });
    }

    // Get existing file
    const { data: existingFile, error: fetchError } = await supabase
      .from('project_files')
      .select('id, content')
      .eq('learner_project_id', learnerProject.id)
      .eq('path', path)
      .single();

    if (fetchError || !existingFile) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    const fileContent = content !== undefined ? content : existingFile.content;
    const fileLanguage = language || detectLanguage(path);
    const sizeBytes = Buffer.byteLength(fileContent, 'utf8');

    const { data: file, error } = await supabase
      .from('project_files')
      .update({
        content: fileContent,
        language: fileLanguage,
        size_bytes: sizeBytes,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingFile.id)
      .eq('learner_project_id', learnerProject.id)
      .select()
      .single();

    if (error) {
      console.error('Error updating file:', error);
      return NextResponse.json({ error: 'Failed to update file' }, { status: 500 });
    }

    // Update learner project last_activity_at
    await supabase
      .from('learner_projects')
      .update({ last_activity_at: new Date().toISOString() })
      .eq('id', learnerProject.id);

    return NextResponse.json({ file });
  } catch (error) {
    console.error('PATCH /api/projects/[id]/files error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id } = await params;

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify learner project exists and belongs to user
    const { data: learnerProject, error: lpError } = await supabase
      .from('learner_projects')
      .select('id, status')
      .eq('user_id', user.id)
      .eq('project_id', id)
      .single();

    if (lpError || !learnerProject) {
      return NextResponse.json({ error: 'Project not started' }, { status: 404 });
    }

    if (['completed', 'abandoned', 'approved'].includes(learnerProject.status)) {
      return NextResponse.json({ error: 'Cannot modify files in completed project' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const path = searchParams.get('path');

    if (!path) {
      return NextResponse.json({ error: 'File path is required' }, { status: 400 });
    }

    const { error } = await supabase
      .from('project_files')
      .delete()
      .eq('learner_project_id', learnerProject.id)
      .eq('path', path);

    if (error) {
      console.error('Error deleting file:', error);
      return NextResponse.json({ error: 'Failed to delete file' }, { status: 500 });
    }

    // Update learner project last_activity_at
    await supabase
      .from('learner_projects')
      .update({ last_activity_at: new Date().toISOString() })
      .eq('id', learnerProject.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/projects/[id]/files error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

function detectLanguage(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase();
  const languageMap: Record<string, string> = {
    'js': 'javascript',
    'jsx': 'javascript',
    'ts': 'typescript',
    'tsx': 'typescript',
    'py': 'python',
    'sql': 'sql',
    'html': 'html',
    'htm': 'html',
    'css': 'css',
    'json': 'json',
    'md': 'markdown',
    'txt': 'text',
    'yaml': 'yaml',
    'yml': 'yaml',
    'sh': 'bash',
    'dockerfile': 'dockerfile',
  };
  return languageMap[ext || ''] || 'text';
}