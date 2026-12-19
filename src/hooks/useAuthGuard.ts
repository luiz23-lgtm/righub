import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

/**
 * Retorna uma função `guard()` que valida se há usuário logado.
 * Se não houver, mostra um toast e leva para a tela de login.
 */
export function useAuthGuard(): (message?: string) => boolean {
  const { profile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  return useCallback(
    (message = 'Entra na panela pra fazer isso, guerreiro.') => {
      if (profile) return true;
      toast.info(message);
      navigate('/login');
      return false;
    },
    [profile, toast, navigate],
  );
}
