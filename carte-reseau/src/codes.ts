/**
 * Ce que veulent dire les numéros d'événement et les codes d'erreur de Windows,
 * en clair. Un numéro absent d'ici n'est pas expliqué : on montre la log telle quelle.
 */

/** Numéro d'événement, avec la source qui l'écrit (le même numéro existe chez plusieurs). */
const EVENEMENTS: [RegExp, Record<number, string>][] = [
  [/Kernel-Power$/, { 41: "Windows a redémarré sans avoir été arrêté proprement." }],
  [/^EventLog$/i, { 6008: "L'arrêt d'avant n'était pas prévu.", 6005: "Windows a démarré.", 6006: "Windows s'est arrêté proprement.", 104: "Un journal de Windows a été vidé." }],
  [/^User32$/, { 1074: "Quelqu'un ou un logiciel a demandé l'arrêt ou le redémarrage." }],
  [/WER-SystemErrorReporting$|^BugCheck$/, { 1001: "Écran bleu : Windows s'est arrêté pour se protéger, puis a redémarré." }],
  [/^disk$/, {
    7: "Le disque a une zone abîmée (bloc défectueux).", 11: "Le contrôleur du disque a signalé une erreur : câble, port ou carte.",
    51: "Erreur pendant une écriture de la mémoire sur le disque.", 52: "Le disque annonce lui-même sa panne prochaine.",
    153: "Le disque n'a pas répondu à temps : Windows a dû recommencer l'opération.", 154: "L'opération a échoué à cause d'une panne matérielle du disque.",
  }],
  [/stor|scsi|raid|ahci|nvme|sas/i, { 11: "Le contrôleur du disque a signalé une erreur.", 129: "Le disque ne répondait plus : Windows a réinitialisé la liaison." }],
  [/ntfs$/i, { 55: "Le système de fichiers du disque est abîmé." }],
  [/WHEA-Logger$/, { 18: "Erreur matérielle grave signalée par le processeur.", 19: "Erreur du processeur, corrigée toute seule.", 47: "Erreur de la mémoire, corrigée toute seule." }],
  [/^Tcpip$/i, { 4198: "Une autre machine utilise déjà cette adresse IP : la carte réseau a été coupée.", 4199: "Une autre machine utilise la même adresse IP." }],
  [/Resource-Exhaustion-Detector$/, { 2004: "Windows n'a presque plus de mémoire ; la log cite les logiciels qui en prennent le plus." }],
  [/^Service Control Manager$/, {
    7000: "Le service n'a pas pu démarrer.", 7001: "Le service n'a pas démarré, car un autre dont il dépend a échoué.", 7009: "Le service a mis trop de temps à démarrer.",
    7011: "Un service n'a pas répondu à temps.", 7022: "Le service est resté bloqué au démarrage.", 7023: "Le service s'est arrêté sur une erreur.",
    7024: "Le service s'est arrêté sur une erreur qui lui est propre.", 7026: "Un pilote n'a pas été chargé au démarrage.",
    7031: "Le service s'est arrêté d'un coup ; Windows essaie de le relancer.", 7034: "Le service s'est arrêté d'un coup.",
  }],
  [/Time-Service$|^W32Time$/, {
    36: "L'heure n'a pas été synchronisée depuis longtemps.", 47: "Le serveur de temps ne répond pas.",
    50: "L'heure s'écartait trop de celle du serveur de temps.", 134: "Le nom du serveur de temps n'a pas été trouvé (DNS).",
  }],
  [/^MSSQL/, {
    823: "Windows n'a pas pu lire ou écrire la base sur le disque.", 824: "Une page de la base est abîmée.", 825: "Lecture réussie seulement après plusieurs essais : le disque faiblit.",
    1105: "Plus de place dans la base.", 1827: "La base a atteint la taille maximale de SQL Express.", 9002: "Le journal des transactions de la base est plein.",
    17806: "Un poste n'a pas pu s'identifier auprès de la base.", 18456: "Connexion à la base refusée : compte ou mot de passe.",
  }],
  [/^Application Error$/, { 1000: "Le logiciel a planté." }],
  [/^Application Hang$/, { 1002: "Le logiciel ne répondait plus et a été fermé." }],
  [/^\.NET Runtime$/, { 1026: "Un logiciel .NET s'est arrêté sur une erreur qu'il n'a pas gérée." }],
  [/DistributedCOM$|^DCOM$/, {
    10010: "Un composant de Windows n'a pas démarré à temps. Sans gravité s'il est isolé.", 10016: "Droit manquant sur un composant de Windows. Très courant et sans effet.",
    10028: "Une autre machine n'a pas répondu.",
  }],
  [/^NETLOGON$/i, { 5719: "Le contrôleur de domaine ne répondait pas. Courant si le réseau démarre après Windows." }],
  [/GroupPolicy$/, { 1058: "Une stratégie du domaine n'a pas pu être lue.", 1129: "Stratégies non appliquées : contrôleur de domaine injoignable." }],
  [/^Schannel$/i, { 36871: "Connexion chiffrée impossible à préparer.", 36874: "Connexion chiffrée refusée : aucun chiffrement en commun avec l'autre machine.", 36887: "L'autre machine a coupé la connexion chiffrée." }],
  [/WindowsUpdateClient$/, { 20: "Une mise à jour de Windows ne s'est pas installée." }],
  [/^volmgr$/i, { 46: "Windows ne peut pas enregistrer le détail des écrans bleus.", 161: "Le détail d'un écran bleu n'a pas pu être enregistré." }],
];

const SERVICES: Record<string, string> = {
  2: "Fichier du service introuvable.", 3: "Dossier du service introuvable.", 5: "Accès refusé : droits du compte du service.",
  1053: "Le service n'a pas répondu à temps (30 secondes en général) : machine lente au démarrage, ou service qui attend la base ou le réseau.",
  1058: "Le service est désactivé.", 1067: "Le programme du service s'est arrêté d'un coup.", 1068: "Un service dont il dépend n'a pas démarré.",
  1069: "Le compte du service est refusé : mot de passe changé ou expiré.", 1075: "Un service dont il dépend n'existe pas.",
};
const LOGICIELS: Record<string, string> = {
  "0x80000003": "Arrêt volontaire du programme sur une erreur interne.", "0xc0000005": "Le programme a touché une zone mémoire interdite : défaut du programme, d'un module ajouté ou de la mémoire.",
  "0xc0000006": "Le programme n'a pas pu être relu depuis le disque ou le réseau.", "0xc00000fd": "Le programme a épuisé sa pile de mémoire.", "0xc0000135": "Un fichier (DLL) manque.",
  "0xc0000142": "Un fichier (DLL) n'a pas pu se charger.", "0xc0000374": "La mémoire du programme est abîmée.", "0xc0000409": "Le programme s'est arrêté lui-même après avoir détecté une erreur grave.",
  "0xe0434352": "Erreur non gérée d'un logiciel .NET : le détail est dans l'événement 1026, à la même heure.",
};
const PILOTE = "un pilote est en cause le plus souvent";
const BLEUS: Record<string, [string, string]> = {
  "0xa": ["IRQL_NOT_LESS_OR_EQUAL", `${PILOTE}, sinon la mémoire`], "0x19": ["BAD_POOL_HEADER", `${PILOTE}, sinon la mémoire`],
  "0x1a": ["MEMORY_MANAGEMENT", "tester les barrettes de mémoire"], "0x1e": ["KMODE_EXCEPTION_NOT_HANDLED", PILOTE],
  "0x24": ["NTFS_FILE_SYSTEM", "le disque ou ses fichiers sont abîmés"], "0x3b": ["SYSTEM_SERVICE_EXCEPTION", PILOTE],
  "0x50": ["PAGE_FAULT_IN_NONPAGED_AREA", "la mémoire, un pilote ou l'antivirus"], "0x7a": ["KERNEL_DATA_INPAGE_ERROR", "le disque, son câble ou son contrôleur ne répond plus bien"],
  "0x7b": ["INACCESSIBLE_BOOT_DEVICE", "Windows ne retrouve plus son disque : contrôleur, RAID ou réglage du BIOS"], "0x7e": ["SYSTEM_THREAD_EXCEPTION_NOT_HANDLED", PILOTE],
  "0x80": ["NMI_HARDWARE_FAILURE", "panne matérielle : regarder l'iDRAC ou l'iLO"], "0x9c": ["MACHINE_CHECK_EXCEPTION", "panne matérielle : processeur, mémoire ou carte mère"],
  "0x9f": ["DRIVER_POWER_STATE_FAILURE", "un pilote n'a pas suivi une mise en veille ou un arrêt : carte réseau ou carte graphique à mettre à jour"],
  "0xc2": ["BAD_POOL_CALLER", PILOTE], "0xc5": ["DRIVER_CORRUPTED_EXPOOL", PILOTE], "0xd1": ["DRIVER_IRQL_NOT_LESS_OR_EQUAL", "pilote, souvent celui de la carte réseau"],
  "0xef": ["CRITICAL_PROCESS_DIED", "un programme vital de Windows s'est arrêté : fichiers de Windows ou disque"], "0xf4": ["CRITICAL_OBJECT_TERMINATION", "souvent le disque de Windows qui ne répond plus"],
  "0x101": ["CLOCK_WATCHDOG_TIMEOUT", "un cœur du processeur ne répond plus : processeur, BIOS ou hyperviseur surchargé"], "0x116": ["VIDEO_TDR_FAILURE", "la carte graphique ne répondait plus : pilote ou carte"],
  "0x124": ["WHEA_UNCORRECTABLE_ERROR", "panne matérielle : processeur, mémoire, alimentation ou température"], "0x133": ["DPC_WATCHDOG_VIOLATION", "pilote trop lent, souvent celui du disque"],
  "0x139": ["KERNEL_SECURITY_CHECK_FAILURE", `${PILOTE}, sinon la mémoire`], "0x154": ["UNEXPECTED_STORE_EXCEPTION", "le disque de Windows, le plus souvent"],
};

/** « Le service s'est arrêté d'un coup. » ; vide si on ne connaît pas ce numéro. */
export const sensEvenement = (source: string, id: number) => EVENEMENTS.find(([s, ids]) => ids[id] && s.test(source.replace(/^Microsoft-Windows-/, "")))?.[1][id] ?? "";

/** Le code d'un écran bleu : « DRIVER_POWER_STATE_FAILURE : un pilote… ». */
export const sensEcranBleu = (code: string) => (BLEUS[code] ? BLEUS[code].join(" : ") : "");

/** Ce que veut dire le code donné avec l'événement ; vide s'il n'est pas dans la liste. */
export function sensCode(source: string, code: string): string {
  if (/WER-SystemErrorReporting$|^BugCheck$/.test(source)) return sensEcranBleu(code);
  return (source === "Service Control Manager" ? SERVICES : LOGICIELS)[code] ?? "";
}
