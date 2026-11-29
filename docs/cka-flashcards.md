# CKA Flashcards (Curriculum v1.37)

Source: CNCF CKA Exam Curriculum v1.37 (github.com/cncf/curriculum).

## Card format

Every card uses the same structure, so it can be parsed line by line (shown indented here so this example is not parsed as a card):

```
    ### <CARD-ID>

    **Objective:** <curriculum objective, word for word>

    **Type:** Concept | Command | YAML

    **Q:** <question on one line>

    **A:**
    <answer body: may span several lines and include fenced code blocks>
```

Parsing rules:

- A card starts at a line beginning with `### ` and ends at the next `### ` or `## ` line.
- `## ` lines are domain headings. They are not cards.
- The card ID prefix maps to the domain:

| Prefix | Domain | Exam weight |
|---|---|---|
| ARC | Cluster Architecture, Installation and Configuration | 25% |
| WRK | Workloads and Scheduling | 15% |
| NET | Services and Networking | 20% |
| STO | Storage | 10% |
| TRB | Troubleshooting | 30% |

Example versions (such as `1.37.1`) are placeholders. Replace them with the versions in your environment.

## Cluster Architecture, Installation and Configuration (25%)

### ARC-001

**Objective:** Manage role based access control (RBAC)

**Type:** Concept

**Q:** What are the four RBAC API objects, and what is the scope of each?

**A:**
- Role: a set of permissions inside one namespace.
- ClusterRole: a set of permissions that is cluster-wide, or a reusable set that can be granted inside a namespace.
- RoleBinding: grants a Role or ClusterRole to subjects inside one namespace.
- ClusterRoleBinding: grants a ClusterRole to subjects across the whole cluster.

All four live in the `rbac.authorization.k8s.io/v1` API group.

### ARC-002

**Objective:** Manage role based access control (RBAC)

**Type:** Concept

**Q:** Can a RoleBinding reference a ClusterRole? What is the effect?

**A:**
Yes. The ClusterRole's permissions apply only inside the RoleBinding's namespace. This lets you define a common role once (for example `view` or `edit`) and grant it per namespace.

### ARC-003

**Objective:** Manage role based access control (RBAC)

**Type:** Command

**Q:** Create a Role named `pod-reader` in namespace `dev` that allows get, list and watch on Pods.

**A:**
```bash
kubectl create role pod-reader --verb=get,list,watch --resource=pods -n dev
```

### ARC-004

**Objective:** Manage role based access control (RBAC)

**Type:** Command

**Q:** Bind the Role `pod-reader` to user `jane` in namespace `dev`.

**A:**
```bash
kubectl create rolebinding jane-pod-reader --role=pod-reader --user=jane -n dev
```
Use `--group=<name>` for groups and `--serviceaccount=<namespace>:<name>` for ServiceAccounts. Use `--clusterrole=<name>` to bind a ClusterRole.

### ARC-005

**Objective:** Manage role based access control (RBAC)

**Type:** YAML

**Q:** Write a Role that lets subjects fully manage Deployments in namespace `dev`.

**A:**
```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: deploy-manager
  namespace: dev
rules:
- apiGroups: ["apps"]
  resources: ["deployments"]
  verbs: ["get", "list", "watch", "create", "update", "patch", "delete"]
```
Deployments are in the `apps` group. Core resources (Pods, Services, ConfigMaps, Secrets) use `apiGroups: [""]`.

### ARC-006

**Objective:** Manage role based access control (RBAC)

**Type:** Concept

**Q:** Which apiGroup do you use in an RBAC rule for Pods, Deployments and Ingresses, and how do you look it up?

**A:**
- Pods: `""` (core group)
- Deployments: `apps`
- Ingresses: `networking.k8s.io`

Look it up with `kubectl api-resources`. In the APIVERSION column, the group is the part before the `/`. If there is no `/` (just `v1`), it is the core group.

### ARC-007

**Objective:** Manage role based access control (RBAC)

**Type:** Command

**Q:** How do you check whether a user or ServiceAccount is allowed to perform an action?

**A:**
```bash
kubectl auth can-i list pods -n dev --as=jane
kubectl auth can-i create deployments -n dev --as=system:serviceaccount:dev:app-sa
kubectl auth can-i --list -n dev --as=jane
```
ServiceAccounts are impersonated as `system:serviceaccount:<namespace>:<name>`.

### ARC-008

**Objective:** Manage role based access control (RBAC)

**Type:** Command

**Q:** Create ServiceAccount `app-sa` in `dev` and give it read-only access to that namespace using a built-in ClusterRole.

**A:**
```bash
kubectl create serviceaccount app-sa -n dev
kubectl create rolebinding app-sa-view --clusterrole=view --serviceaccount=dev:app-sa -n dev
```

### ARC-009

**Objective:** Manage role based access control (RBAC)

**Type:** YAML

**Q:** How do you run a Pod as a specific ServiceAccount, and stop the token from being mounted?

**A:**
```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app
  namespace: dev
spec:
  serviceAccountName: app-sa
  automountServiceAccountToken: false
  containers:
  - name: app
    image: nginx:1.27
```
You cannot change `serviceAccountName` on a running Pod. For a Deployment, use `kubectl set serviceaccount deployment/web app-sa`, which triggers a rollout.

### ARC-010

**Objective:** Manage role based access control (RBAC)

**Type:** Concept

**Q:** How are ServiceAccount tokens delivered to Pods in current Kubernetes versions?

**A:**
Through a projected volume containing a short-lived token from the TokenRequest API. The kubelet rotates it automatically. It is mounted at `/var/run/secrets/kubernetes.io/serviceaccount/`.

Long-lived token Secrets are no longer created automatically. To get a token manually:
```bash
kubectl create token app-sa -n dev --duration=1h
```

### ARC-011

**Objective:** Manage role based access control (RBAC)

**Type:** Concept

**Q:** What are the four main built-in user-facing ClusterRoles?

**A:**
- `cluster-admin`: full access to everything.
- `admin`: full access inside a namespace, including Roles and RoleBindings. Cannot edit the namespace itself or ResourceQuotas.
- `edit`: read and write most objects in a namespace. Cannot view or modify Roles or RoleBindings.
- `view`: read-only access to most objects. Cannot read Secrets.

### ARC-012

**Objective:** Manage role based access control (RBAC)

**Type:** YAML

**Q:** Create a key and CSR for new user `jane` (group `dev-team`) and submit it as a CertificateSigningRequest.

**A:**
```bash
openssl genrsa -out jane.key 2048
openssl req -new -key jane.key -subj "/CN=jane/O=dev-team" -out jane.csr
cat jane.csr | base64 | tr -d '\n'
```
```yaml
apiVersion: certificates.k8s.io/v1
kind: CertificateSigningRequest
metadata:
  name: jane
spec:
  request: <base64 output from above>
  signerName: kubernetes.io/kube-apiserver-client
  expirationSeconds: 86400
  usages:
  - client auth
```

### ARC-013

**Objective:** Manage role based access control (RBAC)

**Type:** Command

**Q:** After creating CSR `jane`, approve it, extract the certificate, and add a kubeconfig context for jane.

**A:**
```bash
kubectl certificate approve jane
kubectl get csr jane -o jsonpath='{.status.certificate}' | base64 -d > jane.crt

kubectl config set-credentials jane --client-certificate=jane.crt --client-key=jane.key --embed-certs=true
kubectl config set-context jane-ctx --cluster=kubernetes --user=jane --namespace=dev
kubectl config use-context jane-ctx
```
Jane still has no permissions until you create a RoleBinding or ClusterRoleBinding for her.

### ARC-014

**Objective:** Manage role based access control (RBAC)

**Type:** Concept

**Q:** In an X.509 client certificate, which fields does Kubernetes use for the username and the group?

**A:**
- CN (Common Name) is the username.
- O (Organization) is the group. Several O fields mean several groups.

Example subject: `/CN=jane/O=dev-team`.

### ARC-015

**Objective:** Manage role based access control (RBAC)

**Type:** Concept

**Q:** Can RBAC deny access? Can you change which role an existing RoleBinding points to?

**A:**
- RBAC has no deny rules. It is purely additive. Anything not explicitly allowed is denied.
- `roleRef` is immutable. To point a binding at a different role, delete and recreate the binding. The `subjects` list can be edited.

### ARC-016

**Objective:** Prepare underlying infrastructure for installing a Kubernetes cluster

**Type:** Concept

**Q:** What must be true of each machine before you run kubeadm?

**A:**
- A supported Linux OS with a CRI container runtime installed and running (for example containerd).
- Control plane nodes: at least 2 CPUs and 2 GB RAM.
- Unique hostname, MAC address and product_uuid per node.
- Full network connectivity between nodes and the required ports open.
- Swap disabled, unless the kubelet is explicitly configured for swap.
- cgroup v2.
- IPv4 forwarding enabled.

### ARC-017

**Objective:** Prepare underlying infrastructure for installing a Kubernetes cluster

**Type:** Command

**Q:** Load the kernel modules and set the sysctls commonly needed for Kubernetes networking.

**A:**
```bash
cat <<EOF | sudo tee /etc/modules-load.d/k8s.conf
overlay
br_netfilter
EOF
sudo modprobe overlay
sudo modprobe br_netfilter

cat <<EOF | sudo tee /etc/sysctl.d/k8s.conf
net.ipv4.ip_forward                 = 1
net.bridge.bridge-nf-call-iptables  = 1
net.bridge.bridge-nf-call-ip6tables = 1
EOF
sudo sysctl --system
```
`net.ipv4.ip_forward = 1` is required by Kubernetes. The bridge settings and modules are needed by many CNI plugins and runtimes.

### ARC-018

**Objective:** Prepare underlying infrastructure for installing a Kubernetes cluster

**Type:** Command

**Q:** How do you disable swap so it stays off after a reboot? Why does it matter?

**A:**
```bash
sudo swapoff -a
sudo sed -i '/ swap / s/^/#/' /etc/fstab
```
By default the kubelet refuses to start when swap is on (`failSwapOn: true` in the kubelet config).

### ARC-019

**Objective:** Prepare underlying infrastructure for installing a Kubernetes cluster

**Type:** Command

**Q:** Configure containerd to use the systemd cgroup driver.

**A:**
```bash
sudo mkdir -p /etc/containerd
containerd config default | sudo tee /etc/containerd/config.toml
sudo sed -i 's/SystemdCgroup = false/SystemdCgroup = true/' /etc/containerd/config.toml
sudo systemctl restart containerd
```
The kubelet and the runtime must use the same cgroup driver. kubeadm configures the kubelet for `systemd` by default. The exact TOML section differs between containerd 1.x and 2.x, so search the file for `SystemdCgroup`.

### ARC-020

**Objective:** Prepare underlying infrastructure for installing a Kubernetes cluster

**Type:** Command

**Q:** How do you check whether a node uses cgroup v2, and why does it matter?

**A:**
```bash
stat -fc %T /sys/fs/cgroup/
```
- `cgroup2fs` means cgroup v2.
- `tmpfs` means cgroup v1.

Since v1.35 the kubelet setting `failCgroupV1` defaults to true, so the kubelet fails to start on cgroup v1 nodes unless explicitly overridden.

### ARC-021

**Objective:** Prepare underlying infrastructure for installing a Kubernetes cluster

**Type:** Command

**Q:** Install kubeadm, kubelet and kubectl on Debian/Ubuntu and prevent accidental upgrades.

**A:**
```bash
sudo apt-get update
sudo apt-get install -y apt-transport-https ca-certificates curl gpg
sudo mkdir -p -m 755 /etc/apt/keyrings
curl -fsSL https://pkgs.k8s.io/core:/stable:/v1.37/deb/Release.key | sudo gpg --dearmor -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg
echo 'deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v1.37/deb/ /' | sudo tee /etc/apt/sources.list.d/kubernetes.list
sudo apt-get update
sudo apt-get install -y kubelet kubeadm kubectl
sudo apt-mark hold kubelet kubeadm kubectl
sudo systemctl enable --now kubelet
```
The pkgs.k8s.io repository is per minor version. To upgrade to a new minor version you must change the URL first.

### ARC-022

**Objective:** Prepare underlying infrastructure for installing a Kubernetes cluster

**Type:** Concept

**Q:** Which ports must be open on control plane and worker nodes?

**A:**
Control plane:
- 6443: kube-apiserver
- 2379-2380: etcd client and peer
- 10250: kubelet API
- 10257: kube-controller-manager
- 10259: kube-scheduler

Workers:
- 10250: kubelet API
- 10256: kube-proxy health
- 30000-32767: NodePort Services

### ARC-023

**Objective:** Create and manage Kubernetes clusters using kubeadm

**Type:** Command

**Q:** Initialise the first control plane node with a specific Pod network CIDR.

**A:**
```bash
sudo kubeadm init \
  --pod-network-cidr=10.244.0.0/16 \
  --apiserver-advertise-address=192.168.1.10 \
  --kubernetes-version=v1.37.1
```
The Pod CIDR must match what your CNI plugin expects and must not overlap the node or Service networks. Add `--control-plane-endpoint` if you may want HA later.

### ARC-024

**Objective:** Create and manage Kubernetes clusters using kubeadm

**Type:** Command

**Q:** After `kubeadm init`, how do you configure kubectl for a regular user?

**A:**
```bash
mkdir -p $HOME/.kube
sudo cp -i /etc/kubernetes/admin.conf $HOME/.kube/config
sudo chown $(id -u):$(id -g) $HOME/.kube/config
```
As root you can instead use `export KUBECONFIG=/etc/kubernetes/admin.conf`.

### ARC-025

**Objective:** Create and manage Kubernetes clusters using kubeadm

**Type:** Concept

**Q:** Right after `kubeadm init`, nodes show NotReady and CoreDNS Pods are Pending. Why?

**A:**
No CNI plugin is installed yet. Nodes stay NotReady until Pod networking works, and CoreDNS cannot start without it.

Install a CNI plugin (for example Calico, Cilium or Flannel) with its manifest or Helm chart, and make sure its Pod CIDR matches `--pod-network-cidr`.

### ARC-026

**Objective:** Create and manage Kubernetes clusters using kubeadm

**Type:** Command

**Q:** Join a worker node. How do you get a new join command if the token has expired?

**A:**
```bash
# on the worker
sudo kubeadm join 192.168.1.10:6443 --token <token> \
  --discovery-token-ca-cert-hash sha256:<hash>

# on a control plane node, to generate a fresh command
kubeadm token create --print-join-command
```
Bootstrap tokens expire after 24 hours by default. List them with `kubeadm token list`.

### ARC-027

**Objective:** Create and manage Kubernetes clusters using kubeadm

**Type:** Concept

**Q:** What are kubeadm init phases, and how can you run one on its own?

**A:**
`kubeadm init` runs a sequence of phases: preflight, certs, kubeconfig, etcd, control-plane, kubelet-start, upload-config, upload-certs, mark-control-plane, bootstrap-token, addon (CoreDNS and kube-proxy), and others.

Run one phase alone with:
```bash
sudo kubeadm init phase <phase-name>
# examples
sudo kubeadm init phase addon coredns
sudo kubeadm init phase upload-certs --upload-certs
```
Skip phases with `kubeadm init --skip-phases=<phase>`.

### ARC-028

**Objective:** Create and manage Kubernetes clusters using kubeadm

**Type:** YAML

**Q:** Initialise a cluster from a kubeadm config file instead of flags.

**A:**
```yaml
apiVersion: kubeadm.k8s.io/v1beta4
kind: ClusterConfiguration
kubernetesVersion: v1.37.1
controlPlaneEndpoint: "k8s-api.example.com:6443"
networking:
  podSubnet: "10.244.0.0/16"
  serviceSubnet: "10.96.0.0/12"
  dnsDomain: "cluster.local"
```
```bash
sudo kubeadm init --config kubeadm-config.yaml
kubeadm config print init-defaults   # shows the full default config and current API version
```

### ARC-029

**Objective:** Create and manage Kubernetes clusters using kubeadm

**Type:** Concept

**Q:** List the key files and directories on a kubeadm control plane node.

**A:**
- `/etc/kubernetes/manifests/`: static Pod manifests (kube-apiserver, etcd, kube-controller-manager, kube-scheduler)
- `/etc/kubernetes/pki/`: cluster certificates and keys (`etcd/` subfolder for etcd)
- `/etc/kubernetes/admin.conf`: admin kubeconfig
- `/etc/kubernetes/kubelet.conf`, `controller-manager.conf`, `scheduler.conf`: component kubeconfigs
- `/var/lib/kubelet/config.yaml`: kubelet configuration
- `/var/lib/etcd/`: etcd data directory

### ARC-030

**Objective:** Create and manage Kubernetes clusters using kubeadm

**Type:** Command

**Q:** Remove a node from the cluster cleanly.

**A:**
```bash
kubectl drain node02 --ignore-daemonsets --delete-emptydir-data
kubectl delete node node02

# on node02
sudo kubeadm reset
sudo rm -rf /etc/cni/net.d
```
`kubeadm reset` does not clean CNI config or iptables/IPVS rules. Remove those manually if needed.

### ARC-031

**Objective:** Create and manage Kubernetes clusters using kubeadm

**Type:** Command

**Q:** Regular Pods are never scheduled on the control plane node. How do you allow them?

**A:**
kubeadm taints control plane nodes with `node-role.kubernetes.io/control-plane:NoSchedule`. Remove the taint:
```bash
kubectl taint nodes cp-1 node-role.kubernetes.io/control-plane:NoSchedule-
```
The trailing `-` removes the taint.

### ARC-032

**Objective:** Manage the lifecycle of Kubernetes clusters

**Type:** Concept

**Q:** What are the main rules for upgrading a kubeadm cluster, and what is the version skew policy?

**A:**
Upgrade rules:
- Upgrade one minor version at a time (for example 1.36 to 1.37, never 1.35 to 1.37).
- Upgrade control plane nodes first, then workers.
- Drain each node before upgrading its kubelet.

Version skew:
- kubelet: never newer than kube-apiserver; can be up to three minor versions older.
- kube-controller-manager and kube-scheduler: not newer than kube-apiserver; up to one minor older.
- kubectl: within one minor version (older or newer) of kube-apiserver.

### ARC-033

**Objective:** Manage the lifecycle of Kubernetes clusters

**Type:** Command

**Q:** Upgrade the first control plane node from 1.36 to 1.37.

**A:**
```bash
# 1. Change the repo URL from v1.36 to v1.37 in /etc/apt/sources.list.d/kubernetes.list
# 2. Upgrade kubeadm
sudo apt-mark unhold kubeadm
sudo apt-get update && sudo apt-get install -y kubeadm='1.37.1-*'
sudo apt-mark hold kubeadm
kubeadm version

# 3. Plan and apply
sudo kubeadm upgrade plan
sudo kubeadm upgrade apply v1.37.1

# 4. Drain, upgrade kubelet and kubectl, restart, uncordon
kubectl drain cp-1 --ignore-daemonsets
sudo apt-mark unhold kubelet kubectl
sudo apt-get install -y kubelet='1.37.1-*' kubectl='1.37.1-*'
sudo apt-mark hold kubelet kubectl
sudo systemctl daemon-reload && sudo systemctl restart kubelet
kubectl uncordon cp-1
```
Other control plane nodes use `kubeadm upgrade node` instead of `kubeadm upgrade apply`.

### ARC-034

**Objective:** Manage the lifecycle of Kubernetes clusters

**Type:** Command

**Q:** Upgrade a worker node after the control plane is upgraded.

**A:**
```bash
# on the worker
sudo apt-mark unhold kubeadm
sudo apt-get update && sudo apt-get install -y kubeadm='1.37.1-*'
sudo apt-mark hold kubeadm
sudo kubeadm upgrade node

# from a machine with kubectl
kubectl drain node01 --ignore-daemonsets --delete-emptydir-data

# on the worker
sudo apt-mark unhold kubelet kubectl
sudo apt-get install -y kubelet='1.37.1-*' kubectl='1.37.1-*'
sudo apt-mark hold kubelet kubectl
sudo systemctl daemon-reload && sudo systemctl restart kubelet

# from a machine with kubectl
kubectl uncordon node01
```

### ARC-035

**Objective:** Manage the lifecycle of Kubernetes clusters

**Type:** Concept

**Q:** What is the difference between cordon and drain, and which drain flags are commonly needed?

**A:**
- `kubectl cordon <node>`: marks the node unschedulable. Existing Pods keep running.
- `kubectl drain <node>`: cordons the node, then evicts its Pods (respecting PodDisruptionBudgets).
- `kubectl uncordon <node>`: makes it schedulable again.

Common drain flags:
- `--ignore-daemonsets`: required when DaemonSet Pods exist.
- `--delete-emptydir-data`: allows evicting Pods that use emptyDir (data is lost).
- `--force`: also deletes Pods not managed by a controller.

### ARC-036

**Objective:** Manage the lifecycle of Kubernetes clusters

**Type:** Command

**Q:** Take an etcd snapshot backup to `/opt/etcd-backup.db`.

**A:**
```bash
sudo ETCDCTL_API=3 etcdctl \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/server.crt \
  --key=/etc/kubernetes/pki/etcd/server.key \
  snapshot save /opt/etcd-backup.db

sudo etcdutl snapshot status /opt/etcd-backup.db -w table
```
Take the endpoint and certificate paths from `/etc/kubernetes/manifests/etcd.yaml`.

### ARC-037

**Objective:** Manage the lifecycle of Kubernetes clusters

**Type:** Command

**Q:** Restore etcd from `/opt/etcd-backup.db` on a kubeadm cluster.

**A:**
```bash
# 1. Restore into a NEW data directory
sudo etcdutl snapshot restore /opt/etcd-backup.db --data-dir=/var/lib/etcd-restored

# 2. Edit /etc/kubernetes/manifests/etcd.yaml
#    volumes -> name: etcd-data -> hostPath.path: /var/lib/etcd-restored

# 3. Wait for etcd and kube-apiserver to come back
watch sudo crictl ps
```
Use `etcdutl` for restore. `etcdctl snapshot restore` was deprecated in etcd 3.5 and removed in 3.6. Changing only the hostPath means the container still sees the data at `/var/lib/etcd`, so the `--data-dir` flag inside the manifest can stay as it is.

### ARC-038

**Objective:** Manage the lifecycle of Kubernetes clusters

**Type:** Command

**Q:** How do you quickly find etcd's endpoint, certificate paths and data directory?

**A:**
```bash
sudo grep -E 'listen-client-urls|cert-file|key-file|trusted-ca-file|data-dir' /etc/kubernetes/manifests/etcd.yaml
kubectl -n kube-system describe pod etcd-cp-1 | grep -E '\-\-'
```
For etcdctl use: `--cacert` = `--trusted-ca-file`, `--cert` = `--cert-file`, `--key` = `--key-file`.

### ARC-039

**Objective:** Manage the lifecycle of Kubernetes clusters

**Type:** Command

**Q:** Check control plane certificate expiry and renew all certificates with kubeadm.

**A:**
```bash
sudo kubeadm certs check-expiration
sudo kubeadm certs renew all

# restart control plane static Pods so they load the new certs
sudo mkdir -p /tmp/manifests
sudo mv /etc/kubernetes/manifests/*.yaml /tmp/manifests/
sleep 20
sudo mv /tmp/manifests/*.yaml /etc/kubernetes/manifests/

# admin.conf was renewed too
sudo cp /etc/kubernetes/admin.conf $HOME/.kube/config
```
`kubeadm upgrade apply` also renews certificates automatically.

### ARC-040

**Objective:** Manage the lifecycle of Kubernetes clusters

**Type:** Concept

**Q:** What are the default certificate lifetimes in a kubeadm cluster, and how do you read a certificate's dates?

**A:**
- Component and client certificates: 1 year.
- CA certificates: 10 years.
- kubelet client certificates rotate automatically (stored at `/var/lib/kubelet/pki/kubelet-client-current.pem`).

Read a certificate:
```bash
openssl x509 -in /etc/kubernetes/pki/apiserver.crt -noout -dates
openssl x509 -in /etc/kubernetes/pki/apiserver.crt -noout -text | grep -A1 "Subject Alternative Name"
```

### ARC-041

**Objective:** Manage the lifecycle of Kubernetes clusters

**Type:** Command

**Q:** How do you check the versions of the cluster and its components?

**A:**
```bash
kubectl version            # client and server (kube-apiserver)
kubectl get nodes          # VERSION column = kubelet version per node
kubeadm version
kubelet --version
sudo kubeadm upgrade plan  # available upgrade targets
```

### ARC-042

**Objective:** Implement and configure a highly-available control plane

**Type:** Concept

**Q:** What is the difference between stacked etcd and external etcd HA topologies?

**A:**
- Stacked: each control plane node runs its own etcd member. Fewer machines and simpler to set up, but losing a node loses both a control plane instance and an etcd member. This is the kubeadm default.
- External: etcd runs on separate hosts. Control plane and etcd failures are decoupled, but it needs more machines and more setup.

### ARC-043

**Objective:** Implement and configure a highly-available control plane

**Type:** Concept

**Q:** How does etcd quorum work, and why use an odd number of members?

**A:**
Quorum = (n / 2) + 1, rounded down. The cluster needs a quorum of healthy members to accept writes.
- 3 members: quorum 2, tolerates 1 failure.
- 5 members: quorum 3, tolerates 2 failures.
- 4 members: quorum 3, still tolerates only 1 failure.

An even number adds cost without adding fault tolerance.

### ARC-044

**Objective:** Implement and configure a highly-available control plane

**Type:** Command

**Q:** Initialise an HA control plane behind a load balancer, then join a second control plane node.

**A:**
```bash
# first control plane node
sudo kubeadm init \
  --control-plane-endpoint "k8s-lb.example.com:6443" \
  --upload-certs \
  --pod-network-cidr=10.244.0.0/16

# each additional control plane node
sudo kubeadm join k8s-lb.example.com:6443 --token <token> \
  --discovery-token-ca-cert-hash sha256:<hash> \
  --control-plane --certificate-key <key>
```
`--upload-certs` stores the encrypted control plane certificates in the cluster so other control plane nodes can download them with `--certificate-key`.

### ARC-045

**Objective:** Implement and configure a highly-available control plane

**Type:** Command

**Q:** The certificate key from `kubeadm init --upload-certs` has expired. How do you get a new one?

**A:**
The uploaded certificates (Secret `kubeadm-certs` in `kube-system`) are deleted after 2 hours. Re-upload and print a new key:
```bash
sudo kubeadm init phase upload-certs --upload-certs
kubeadm token create --print-join-command
```
Append `--control-plane --certificate-key <new-key>` to the join command.

### ARC-046

**Objective:** Implement and configure a highly-available control plane

**Type:** Concept

**Q:** Why does an HA control plane need a load balancer, and what are typical options?

**A:**
Clients (kubelets, kubectl, components) need one stable address for the API server even when a control plane node fails. The load balancer forwards TCP 6443 to all healthy kube-apiservers and health-checks them (for example `/livez`).

Options: HAProxy with keepalived, kube-vip, or a cloud load balancer.

Set `--control-plane-endpoint` at init time. Changing it later is hard because it is baked into certificates and kubeconfigs.

### ARC-047

**Objective:** Implement and configure a highly-available control plane

**Type:** Concept

**Q:** In an HA control plane, which components run active-active and which use leader election?

**A:**
- kube-apiserver: active-active. All instances serve requests behind the load balancer.
- etcd: Raft consensus with one leader among members.
- kube-controller-manager and kube-scheduler: run on every control plane node, but only the elected leader does work.

Leader election uses Lease objects:
```bash
kubectl get lease -n kube-system
```

### ARC-048

**Objective:** Use Helm and Kustomize to install cluster components

**Type:** Concept

**Q:** Define these Helm terms: chart, release, repository, values.

**A:**
- Chart: a package of templated Kubernetes manifests plus metadata (`Chart.yaml`) and default values (`values.yaml`).
- Release: one installed instance of a chart in a cluster, with a name and revision history.
- Repository: an HTTP or OCI location that hosts charts.
- Values: configuration that fills in the chart's templates. Override with `-f file.yaml` or `--set key=value`.

### ARC-049

**Objective:** Use Helm and Kustomize to install cluster components

**Type:** Command

**Q:** Install metrics-server from its Helm repository into `kube-system`.

**A:**
```bash
helm repo add metrics-server https://kubernetes-sigs.github.io/metrics-server/
helm repo update
helm search repo metrics-server
helm install metrics-server metrics-server/metrics-server -n kube-system
helm list -n kube-system
```
Use `--create-namespace` when installing into a namespace that does not exist yet.

### ARC-050

**Objective:** Use Helm and Kustomize to install cluster components

**Type:** Command

**Q:** How do you see a chart's default values, override them, and see what values a release uses?

**A:**
```bash
helm show values metrics-server/metrics-server > values.yaml
helm install metrics-server metrics-server/metrics-server -n kube-system -f values.yaml
helm install metrics-server metrics-server/metrics-server -n kube-system --set replicas=2
helm get values metrics-server -n kube-system        # user-supplied values
helm get values metrics-server -n kube-system --all  # all computed values
```
Precedence: `--set` overrides `-f` files. Later `-f` files override earlier ones.

### ARC-051

**Objective:** Use Helm and Kustomize to install cluster components

**Type:** Command

**Q:** Upgrade, inspect history, roll back and uninstall a Helm release.

**A:**
```bash
helm upgrade metrics-server metrics-server/metrics-server -n kube-system --version <chart-version> -f values.yaml
helm upgrade --install myapp repo/chart -n app --create-namespace   # install if missing
helm history metrics-server -n kube-system
helm rollback metrics-server 1 -n kube-system
helm uninstall metrics-server -n kube-system
helm list -A
```

### ARC-052

**Objective:** Use Helm and Kustomize to install cluster components

**Type:** Command

**Q:** How do you render a chart's manifests without installing it, or download it locally?

**A:**
```bash
helm template metrics-server metrics-server/metrics-server -n kube-system -f values.yaml > rendered.yaml
helm install metrics-server metrics-server/metrics-server -n kube-system --dry-run
helm pull metrics-server/metrics-server --untar
helm install metrics-server ./metrics-server -n kube-system
```

### ARC-053

**Objective:** Use Helm and Kustomize to install cluster components

**Type:** Concept

**Q:** What is Kustomize, and how does it differ from Helm?

**A:**
Kustomize customises plain YAML without templates. You keep a base set of manifests and apply overlays (for example dev and prod) that patch them, set namespaces, add labels, change images, and generate ConfigMaps or Secrets.

It is built into kubectl (`kubectl apply -k`). It has no release tracking, no rollback and no packaging. Helm uses templates plus values and tracks releases.

### ARC-054

**Objective:** Use Helm and Kustomize to install cluster components

**Type:** YAML

**Q:** Write a `kustomization.yaml` that deploys two files into namespace `prod`, adds a name prefix, pins the nginx image tag and sets replicas.

**A:**
```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: prod
namePrefix: prod-
resources:
- deployment.yaml
- service.yaml
images:
- name: nginx
  newTag: "1.27"
replicas:
- name: web
  count: 3
```

### ARC-055

**Objective:** Use Helm and Kustomize to install cluster components

**Type:** Command

**Q:** How do you preview, apply and delete a Kustomize directory?

**A:**
```bash
kubectl kustomize ./overlays/prod          # render to stdout
kubectl apply -k ./overlays/prod
kubectl delete -k ./overlays/prod
kubectl diff -k ./overlays/prod
```

### ARC-056

**Objective:** Use Helm and Kustomize to install cluster components

**Type:** YAML

**Q:** Write a prod overlay that reuses a base and patches the Deployment `web` to 5 replicas.

**A:**
Layout:
```
base/            deployment.yaml, service.yaml, kustomization.yaml
overlays/prod/   kustomization.yaml, replicas-patch.yaml
```
`overlays/prod/kustomization.yaml`:
```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
- ../../base
namespace: prod
patches:
- path: replicas-patch.yaml
```
`overlays/prod/replicas-patch.yaml`:
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 5
```
The patch target is matched by kind and name.

### ARC-057

**Objective:** Use Helm and Kustomize to install cluster components

**Type:** YAML

**Q:** How do Kustomize generators create ConfigMaps and Secrets, and why do generated names have a hash suffix?

**A:**
```yaml
configMapGenerator:
- name: app-config
  literals:
  - LOG_LEVEL=info
  files:
  - app.properties
secretGenerator:
- name: db-secret
  literals:
  - password=s3cr3t
```
Generated names get a content hash suffix (for example `app-config-7g2k9d`), and references in Deployments are updated to match. Changing the data changes the name, which triggers a rollout. Disable with:
```yaml
generatorOptions:
  disableNameSuffixHash: true
```

### ARC-058

**Objective:** Understand extension interfaces (CNI, CSI, CRI, etc.)

**Type:** Concept

**Q:** What do CRI, CNI and CSI stand for, and what does each do?

**A:**
- CRI (Container Runtime Interface): gRPC API between the kubelet and the container runtime (containerd, CRI-O). Runs containers and pulls images.
- CNI (Container Network Interface): plugins that give Pods network interfaces and IPs, set up routes, and often enforce NetworkPolicy (Calico, Cilium, Flannel).
- CSI (Container Storage Interface): standard API for storage drivers to provision, attach and mount volumes (cloud disks, NFS, Ceph).

### ARC-059

**Objective:** Understand extension interfaces (CNI, CSI, CRI, etc.)

**Type:** Command

**Q:** How do you inspect containers directly through the CRI on a node?

**A:**
Use `crictl`, which talks to the runtime over its CRI socket.
```bash
sudo crictl ps -a          # containers, including exited
sudo crictl pods           # Pod sandboxes
sudo crictl images
sudo crictl logs <container-id>
sudo crictl inspect <container-id>
sudo crictl info           # runtime status and config
```
The endpoint is set in `/etc/crictl.yaml` (for containerd: `unix:///run/containerd/containerd.sock`). Docker Engine support via dockershim was removed in v1.24.

### ARC-060

**Objective:** Understand extension interfaces (CNI, CSI, CRI, etc.)

**Type:** Concept

**Q:** Where does a node keep CNI configuration and binaries, and which plugins enforce NetworkPolicy?

**A:**
- Config: `/etc/cni/net.d/` (the runtime uses the first file in lexical order).
- Binaries: `/opt/cni/bin/`.

NetworkPolicy enforcement depends on the plugin. Calico and Cilium enforce it. Flannel alone does not. If the plugin does not support it, NetworkPolicy objects are accepted by the API but have no effect.

### ARC-061

**Objective:** Understand extension interfaces (CNI, CSI, CRI, etc.)

**Type:** Concept

**Q:** How is a CSI driver typically deployed, and how do you see which CSI drivers are installed?

**A:**
- Controller plugin: a Deployment or StatefulSet that creates, deletes, attaches and resizes volumes, with sidecars such as external-provisioner and external-attacher.
- Node plugin: a DaemonSet that mounts volumes on each node, registered with the kubelet.

```bash
kubectl get csidrivers
kubectl get csinodes
kubectl get storageclass   # PROVISIONER column shows the CSI driver name
```

### ARC-062

**Objective:** Understand extension interfaces (CNI, CSI, CRI, etc.)

**Type:** Concept

**Q:** Besides CRI, CNI and CSI, what other ways can you extend Kubernetes?

**A:**
- CustomResourceDefinitions: add new resource types.
- Admission webhooks (MutatingWebhookConfiguration, ValidatingWebhookConfiguration) and ValidatingAdmissionPolicy: change or reject requests.
- API aggregation layer (APIService): plug in extra APIs, for example metrics-server serves `metrics.k8s.io`.
- Scheduler plugins and extra schedulers.
- kubectl plugins (`kubectl-<name>` binaries on PATH).

### ARC-063

**Objective:** Understand CRDs, install and configure operators

**Type:** Concept

**Q:** What is the difference between a CRD, a custom resource and an operator?

**A:**
- CRD (CustomResourceDefinition): registers a new resource type (kind) with the API server.
- Custom resource: an object of that new kind, for example a `Certificate` or `Backup`.
- Operator: a controller that watches custom resources and acts on them to manage an application (install, scale, back up, upgrade). Operator = CRDs + controller + domain knowledge.

A CRD alone only stores data. Without a controller, nothing happens when you create a custom resource.

### ARC-064

**Objective:** Understand CRDs, install and configure operators

**Type:** YAML

**Q:** Write a minimal namespaced CRD for kind `Backup` in group `example.com`.

**A:**
```yaml
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: backups.example.com     # must be <plural>.<group>
spec:
  group: example.com
  scope: Namespaced
  names:
    plural: backups
    singular: backup
    kind: Backup
    shortNames: ["bk"]
  versions:
  - name: v1
    served: true
    storage: true
    schema:
      openAPIV3Schema:
        type: object
        properties:
          spec:
            type: object
            properties:
              schedule:
                type: string
```

### ARC-065

**Objective:** Understand CRDs, install and configure operators

**Type:** Command

**Q:** How do you discover installed CRDs and learn the fields of a custom resource?

**A:**
```bash
kubectl get crd
kubectl get crd backups.example.com -o yaml
kubectl api-resources --api-group=example.com
kubectl explain backup.spec
kubectl explain backup --recursive
kubectl get backups -A
```

### ARC-066

**Objective:** Understand CRDs, install and configure operators

**Type:** Command

**Q:** Install an operator with Helm (cert-manager as an example) and verify its CRDs and controller.

**A:**
```bash
helm repo add jetstack https://charts.jetstack.io
helm repo update
helm install cert-manager jetstack/cert-manager \
  -n cert-manager --create-namespace \
  --set crds.enabled=true

kubectl get pods -n cert-manager
kubectl get crd | grep cert-manager.io
```
Then configure it by creating its custom resources (for example `Issuer` and `Certificate`).

### ARC-067

**Objective:** Understand CRDs, install and configure operators

**Type:** Concept

**Q:** What happens if you apply a custom resource before its CRD exists, and what happens when you delete a CRD?

**A:**
- Applying a custom resource before its CRD gives an error like `no matches for kind "Backup" in version "example.com/v1"`. Install CRDs first.
- Deleting a CRD deletes every custom resource of that kind in all namespaces.

## Workloads and Scheduling (15%)

### WRK-001

**Objective:** Understand application deployments and how to perform rolling update and rollbacks

**Type:** Command

**Q:** Create a Deployment `web` with image `nginx:1.27` and 3 replicas. How do you generate its YAML instead?

**A:**
```bash
kubectl create deployment web --image=nginx:1.27 --replicas=3
kubectl create deployment web --image=nginx:1.27 --replicas=3 --dry-run=client -o yaml > web.yaml
```
`--dry-run=client -o yaml` works with most `kubectl create` and `kubectl run` commands and is the fastest way to get a YAML skeleton.

### WRK-002

**Objective:** Understand application deployments and how to perform rolling update and rollbacks

**Type:** Concept

**Q:** How does a Deployment perform a rolling update?

**A:**
A Deployment manages ReplicaSets, and each ReplicaSet manages Pods. When the Pod template changes, the Deployment creates a new ReplicaSet and gradually scales it up while scaling the old one down, within the limits of `maxSurge` and `maxUnavailable`. Old ReplicaSets are kept (scaled to 0) so you can roll back.

### WRK-003

**Objective:** Understand application deployments and how to perform rolling update and rollbacks

**Type:** YAML

**Q:** Configure a Deployment to never drop below the desired replica count during updates, adding at most one extra Pod at a time.

**A:**
```yaml
spec:
  replicas: 4
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
```
- Defaults: `maxSurge: 25%`, `maxUnavailable: 25%`.
- The other strategy, `type: Recreate`, deletes all old Pods before creating new ones (causes downtime).

### WRK-004

**Objective:** Understand application deployments and how to perform rolling update and rollbacks

**Type:** Command

**Q:** Update the image of container `nginx` in Deployment `web` to `nginx:1.28` and watch the rollout.

**A:**
```bash
kubectl set image deployment/web nginx=nginx:1.28
kubectl rollout status deployment/web
```
The left side of `=` is the container name, not the image name. Check container names with `kubectl get deploy web -o jsonpath='{.spec.template.spec.containers[*].name}'`.

### WRK-005

**Objective:** Understand application deployments and how to perform rolling update and rollbacks

**Type:** Command

**Q:** View rollout history and roll back to the previous revision, or to a specific one.

**A:**
```bash
kubectl rollout history deployment/web
kubectl rollout history deployment/web --revision=2
kubectl rollout undo deployment/web
kubectl rollout undo deployment/web --to-revision=2
```

### WRK-006

**Objective:** Understand application deployments and how to perform rolling update and rollbacks

**Type:** Command

**Q:** How do you record a reason for a change so it appears in rollout history, and how many revisions are kept?

**A:**
```bash
kubectl annotate deployment/web kubernetes.io/change-cause="update nginx to 1.28"
```
The CHANGE-CAUSE column in `kubectl rollout history` reads this annotation. The old `--record` flag is deprecated.

`spec.revisionHistoryLimit` controls how many old ReplicaSets are kept (default 10).

### WRK-007

**Objective:** Understand application deployments and how to perform rolling update and rollbacks

**Type:** Command

**Q:** Pause a Deployment to make several changes, resume it, and restart all its Pods without changing the spec.

**A:**
```bash
kubectl rollout pause deployment/web
kubectl set image deployment/web nginx=nginx:1.28
kubectl set resources deployment/web -c nginx --limits=cpu=500m,memory=256Mi
kubectl rollout resume deployment/web     # one rollout for all changes

kubectl rollout restart deployment/web    # new Pods, same spec
```

### WRK-008

**Objective:** Understand application deployments and how to perform rolling update and rollbacks

**Type:** Concept

**Q:** Which changes trigger a new Deployment revision, and which do not?

**A:**
Only changes to the Pod template (`.spec.template`) create a new ReplicaSet and revision: image, env, resources, labels in the template, and so on.

Scaling (`kubectl scale deployment web --replicas=5`) and changing the strategy do not create a new revision.

### WRK-009

**Objective:** Use ConfigMaps and Secrets to configure applications

**Type:** Command

**Q:** Create a ConfigMap from literals, from a file, and from an env file.

**A:**
```bash
kubectl create configmap app-config --from-literal=LOG_LEVEL=info --from-literal=MODE=prod
kubectl create configmap nginx-conf --from-file=nginx.conf
kubectl create configmap nginx-conf --from-file=custom-key=nginx.conf
kubectl create configmap app-env --from-env-file=app.env
```
With `--from-file`, the key defaults to the file name.

### WRK-010

**Objective:** Use ConfigMaps and Secrets to configure applications

**Type:** Command

**Q:** Create a generic Secret, a TLS Secret and an image pull Secret.

**A:**
```bash
kubectl create secret generic db-secret --from-literal=username=admin --from-literal=password='S3cret!'
kubectl create secret tls web-tls --cert=tls.crt --key=tls.key
kubectl create secret docker-registry regcred \
  --docker-server=registry.example.com \
  --docker-username=user --docker-password=pass
```
Use an image pull Secret in a Pod with `spec.imagePullSecrets: [{name: regcred}]`.

### WRK-011

**Objective:** Use ConfigMaps and Secrets to configure applications

**Type:** YAML

**Q:** Load all keys of ConfigMap `app-config` as environment variables, and set `DB_PASSWORD` from Secret `db-secret` key `password`.

**A:**
```yaml
containers:
- name: app
  image: myapp:1.0
  envFrom:
  - configMapRef:
      name: app-config
  env:
  - name: DB_PASSWORD
    valueFrom:
      secretKeyRef:
        name: db-secret
        key: password
```
Single keys from a ConfigMap use `valueFrom.configMapKeyRef`. Whole Secrets use `envFrom.secretRef`.

### WRK-012

**Objective:** Use ConfigMaps and Secrets to configure applications

**Type:** YAML

**Q:** Mount ConfigMap `nginx-conf` as files under `/etc/nginx/conf.d` and Secret `web-tls` under `/etc/tls`.

**A:**
```yaml
spec:
  containers:
  - name: nginx
    image: nginx:1.27
    volumeMounts:
    - name: conf
      mountPath: /etc/nginx/conf.d
      readOnly: true
    - name: tls
      mountPath: /etc/tls
      readOnly: true
  volumes:
  - name: conf
    configMap:
      name: nginx-conf
  - name: tls
    secret:
      secretName: web-tls
```
Each key becomes a file. Use `items` to select specific keys. Note `configMap.name` versus `secret.secretName`.

### WRK-013

**Objective:** Use ConfigMaps and Secrets to configure applications

**Type:** Concept

**Q:** If you update a ConfigMap, which consumers see the change?

**A:**
- Environment variables: never updated. Restart the Pods (`kubectl rollout restart`).
- Volume mounts: updated automatically after the kubelet sync delay (usually under a minute or two).
- Volume mounts using `subPath`: never updated.
- Immutable ConfigMaps (`immutable: true`): cannot be changed at all. Delete and recreate.

### WRK-014

**Objective:** Use ConfigMaps and Secrets to configure applications

**Type:** Concept

**Q:** Are Kubernetes Secrets encrypted? How do you protect them better?

**A:**
By default, Secret values are only base64-encoded, and they are stored unencrypted in etcd.

To protect them:
- Enable encryption at rest: create an `EncryptionConfiguration` file and pass it to kube-apiserver with `--encryption-provider-config`.
- Restrict `get`, `list` and `watch` on Secrets with RBAC.
- Mount Secrets as files rather than env vars where possible.

### WRK-015

**Objective:** Use ConfigMaps and Secrets to configure applications

**Type:** Command

**Q:** Read the decoded value of key `password` in Secret `db-secret`.

**A:**
```bash
kubectl get secret db-secret -o jsonpath='{.data.password}' | base64 -d
```

### WRK-016

**Objective:** Use ConfigMaps and Secrets to configure applications

**Type:** YAML

**Q:** Write a Secret in YAML without base64-encoding the values yourself, and make it immutable.

**A:**
```yaml
apiVersion: v1
kind: Secret
metadata:
  name: db-secret
type: Opaque
stringData:
  username: admin
  password: S3cret!
immutable: true
```
`stringData` takes plain text. The API server encodes it into `data`. Values under `data` must already be base64-encoded.

### WRK-017

**Objective:** Configure workload autoscaling

**Type:** Concept

**Q:** Compare HPA, VPA and Cluster Autoscaler.

**A:**
- HorizontalPodAutoscaler (HPA): changes the number of replicas based on metrics such as CPU or memory. Built into Kubernetes.
- VerticalPodAutoscaler (VPA): recommends or changes CPU and memory requests of Pods. A separate add-on.
- Cluster Autoscaler (or Karpenter): adds or removes nodes when Pods cannot be scheduled or nodes are underused. Cloud or infrastructure specific.

### WRK-018

**Objective:** Configure workload autoscaling

**Type:** Command

**Q:** Autoscale Deployment `web` between 2 and 10 replicas at 50% average CPU utilisation.

**A:**
```bash
kubectl autoscale deployment web --cpu-percent=50 --min=2 --max=10
kubectl get hpa
kubectl describe hpa web
```
Recent kubectl versions also offer `--cpu=50%` and `--memory` flags. Check `kubectl autoscale --help` in your environment.

### WRK-019

**Objective:** Configure workload autoscaling

**Type:** YAML

**Q:** Write an `autoscaling/v2` HPA for Deployment `web` (2 to 10 replicas, 50% CPU) with a 5 minute scale-down stabilisation window.

**A:**
```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: web
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: web
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 50
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300
```

### WRK-020

**Objective:** Configure workload autoscaling

**Type:** Concept

**Q:** An HPA shows `<unknown>/50%` in TARGETS. What are the usual causes, and how does HPA calculate replicas?

**A:**
Usual causes:
- metrics-server is not installed or not working (`kubectl top pods` fails).
- The target containers have no CPU request, so utilisation cannot be calculated.
- Pods are not running yet.

Formula: desiredReplicas = ceil(currentReplicas × currentMetricValue / targetValue).

### WRK-021

**Objective:** Configure workload autoscaling

**Type:** Command

**Q:** Install metrics-server from its release manifest and confirm it works.

**A:**
```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
kubectl -n kube-system rollout status deployment/metrics-server
kubectl top nodes
```
In lab clusters with self-signed kubelet certificates, add `--kubelet-insecure-tls` to the metrics-server container args.

### WRK-022

**Objective:** Configure workload autoscaling

**Type:** Command

**Q:** Change the CPU of a running Pod's container without recreating the Pod.

**A:**
Use in-place Pod resize through the `resize` subresource:
```bash
kubectl patch pod web --subresource resize --patch \
  '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"800m"},"limits":{"cpu":"800m"}}}]}}'
kubectl get pod web -o jsonpath='{.status.containerStatuses[0].resources}'
```
`resizePolicy` per resource decides whether the container restarts: `NotRequired` (default) or `RestartContainer`. A Pod's QoS class cannot change through a resize.

### WRK-023

**Objective:** Understand the primitives used to create robust, self-healing, application deployments

**Type:** Concept

**Q:** Which workload controller fits each use case?

**A:**
- Deployment: stateless apps with rolling updates (web servers, APIs).
- StatefulSet: apps needing stable names, stable storage and ordered startup (databases, Kafka).
- DaemonSet: one Pod per node (log agents, CNI, kube-proxy, node exporters).
- Job: run to completion (batch tasks, migrations).
- CronJob: run Jobs on a schedule (backups, reports).
- ReplicaSet: keeps N Pods running. Normally managed by a Deployment, not used directly.

### WRK-024

**Objective:** Understand the primitives used to create robust, self-healing, application deployments

**Type:** Concept

**Q:** What do liveness, readiness and startup probes do when they fail?

**A:**
- Liveness: the kubelet restarts the container.
- Readiness: the Pod is removed from Service endpoints. It is not restarted.
- Startup: while it has not yet succeeded, liveness and readiness checks are disabled. If it fails past its threshold, the container is restarted. Use it for slow-starting apps.

Probe mechanisms: `httpGet`, `tcpSocket`, `exec`, `grpc`.

### WRK-025

**Objective:** Understand the primitives used to create robust, self-healing, application deployments

**Type:** YAML

**Q:** Add an HTTP liveness probe, a TCP readiness probe and an exec startup probe to a container.

**A:**
```yaml
containers:
- name: app
  image: myapp:1.0
  livenessProbe:
    httpGet:
      path: /healthz
      port: 8080
    initialDelaySeconds: 10
    periodSeconds: 10
    failureThreshold: 3
  readinessProbe:
    tcpSocket:
      port: 8080
    periodSeconds: 5
  startupProbe:
    exec:
      command: ["cat", "/tmp/started"]
    periodSeconds: 10
    failureThreshold: 30     # up to 300 s to start
```

### WRK-026

**Objective:** Understand the primitives used to create robust, self-healing, application deployments

**Type:** Concept

**Q:** What are the Pod restart policies, and what happens when a container keeps crashing?

**A:**
- `Always` (default): restart on any exit. Required for Deployments, StatefulSets and DaemonSets.
- `OnFailure`: restart only on non-zero exit. Common for Jobs.
- `Never`: never restart.

Repeated crashes are restarted with exponential back-off (10 s, 20 s, 40 s, up to 5 minutes by default). The Pod shows `CrashLoopBackOff` while waiting.

### WRK-027

**Objective:** Understand the primitives used to create robust, self-healing, application deployments

**Type:** Concept

**Q:** What guarantees does a StatefulSet give that a Deployment does not?

**A:**
- Stable, ordered Pod names: `web-0`, `web-1`, `web-2`.
- Ordered creation, scaling and deletion by default (`podManagementPolicy: OrderedReady`).
- Stable DNS names through a headless Service: `web-0.<service>.<namespace>.svc.cluster.local`.
- Stable storage: `volumeClaimTemplates` creates one PVC per Pod (`data-web-0`), which is reattached if the Pod is rescheduled.
- PVCs are not deleted when you scale down or delete the StatefulSet (by default).

### WRK-028

**Objective:** Understand the primitives used to create robust, self-healing, application deployments

**Type:** Command

**Q:** Create a Job, a CronJob that runs every 5 minutes, and trigger the CronJob manually.

**A:**
```bash
kubectl create job pi --image=perl:5.34 -- perl -Mbignum=bpi -wle 'print bpi(100)'
kubectl create cronjob report --image=busybox:1.36 --schedule="*/5 * * * *" -- /bin/sh -c 'date; echo done'
kubectl create job report-manual --from=cronjob/report
kubectl get jobs,cronjobs
```

### WRK-029

**Objective:** Understand the primitives used to create robust, self-healing, application deployments

**Type:** YAML

**Q:** Write a Job that runs 6 completions, 2 at a time, retries at most 3 times, and is killed after 10 minutes.

**A:**
```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: batch
spec:
  completions: 6
  parallelism: 2
  backoffLimit: 3
  activeDeadlineSeconds: 600
  ttlSecondsAfterFinished: 3600
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: worker
        image: busybox:1.36
        command: ["sh", "-c", "echo working; sleep 5"]
```
A Job's `restartPolicy` must be `Never` or `OnFailure`.

### WRK-030

**Objective:** Understand the primitives used to create robust, self-healing, application deployments

**Type:** YAML

**Q:** Make sure at least 2 Pods of `app=web` stay up during voluntary disruptions such as `kubectl drain`.

**A:**
```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: web-pdb
spec:
  minAvailable: 2
  selector:
    matchLabels:
      app: web
```
Imperative version: `kubectl create pdb web-pdb --selector=app=web --min-available=2`. You can use `maxUnavailable` instead of `minAvailable`. PDBs do not protect against involuntary disruptions such as node crashes.

### WRK-031

**Objective:** Understand the primitives used to create robust, self-healing, application deployments

**Type:** YAML

**Q:** Add an init container that waits for Service `db`, and a native sidecar container that runs for the life of the Pod.

**A:**
```yaml
spec:
  initContainers:
  - name: wait-for-db
    image: busybox:1.36
    command: ["sh", "-c", "until nslookup db; do sleep 2; done"]
  - name: log-shipper            # native sidecar
    image: busybox:1.36
    restartPolicy: Always
    command: ["sh", "-c", "tail -F /var/log/app/app.log"]
    volumeMounts:
    - name: logs
      mountPath: /var/log/app
  containers:
  - name: app
    image: myapp:1.0
    volumeMounts:
    - name: logs
      mountPath: /var/log/app
  volumes:
  - name: logs
    emptyDir: {}
```
Regular init containers run one after another and must finish before app containers start. An init container with `restartPolicy: Always` is a sidecar: it starts before the app containers and keeps running.

### WRK-032

**Objective:** Understand the primitives used to create robust, self-healing, application deployments

**Type:** Concept

**Q:** How do you create a DaemonSet quickly, and why might it skip control plane nodes?

**A:**
There is no `kubectl create daemonset`. Generate a Deployment and edit it:
```bash
kubectl create deployment agent --image=busybox:1.36 --dry-run=client -o yaml > ds.yaml
# change kind to DaemonSet, delete replicas, strategy and status
```
DaemonSet Pods skip nodes with taints they do not tolerate. Control plane nodes have `node-role.kubernetes.io/control-plane:NoSchedule`, so add a matching toleration to run there.

### WRK-033

**Objective:** Configure Pod admission and scheduling (limits, node affinity, etc.)

**Type:** Concept

**Q:** What is the difference between resource requests and limits?

**A:**
- Requests: what the scheduler reserves. A Pod is only placed on a node with enough unreserved allocatable capacity.
- Limits: the maximum a container may use at runtime.
  - CPU over the limit: throttled.
  - Memory over the limit: the container is OOMKilled (exit code 137).

Units: CPU in cores or millicores (`500m` = 0.5 core). Memory in bytes with suffixes (`128Mi`, `1Gi`).

### WRK-034

**Objective:** Configure Pod admission and scheduling (limits, node affinity, etc.)

**Type:** Concept

**Q:** What are the three Pod QoS classes, and which Pods are evicted first under node memory pressure?

**A:**
- Guaranteed: every container has CPU and memory requests equal to limits.
- Burstable: at least one container has a request or limit, but the Pod does not meet Guaranteed.
- BestEffort: no requests or limits on any container.

Under pressure, the kubelet evicts BestEffort first, then Burstable Pods using more than their requests, and Guaranteed last. Check with `kubectl get pod web -o jsonpath='{.status.qosClass}'`.

### WRK-035

**Objective:** Configure Pod admission and scheduling (limits, node affinity, etc.)

**Type:** YAML

**Q:** Set default CPU and memory requests and limits for containers in namespace `dev`, with a maximum per container.

**A:**
```yaml
apiVersion: v1
kind: LimitRange
metadata:
  name: defaults
  namespace: dev
spec:
  limits:
  - type: Container
    default:              # default limits
      cpu: 500m
      memory: 256Mi
    defaultRequest:       # default requests
      cpu: 100m
      memory: 128Mi
    max:
      cpu: "1"
      memory: 512Mi
```
LimitRange is applied at admission time. It does not change Pods that already exist.

### WRK-036

**Objective:** Configure Pod admission and scheduling (limits, node affinity, etc.)

**Type:** Command

**Q:** Limit namespace `dev` to 10 Pods and set total CPU and memory caps. What side effect does a CPU or memory quota have?

**A:**
```bash
kubectl create quota dev-quota -n dev \
  --hard=pods=10,requests.cpu=4,requests.memory=8Gi,limits.cpu=8,limits.memory=16Gi
kubectl describe quota dev-quota -n dev
```
Once a quota covers `requests.cpu` or `limits.memory` (and so on), every new Pod in the namespace must specify those values or it is rejected. A LimitRange with defaults avoids this.

### WRK-037

**Objective:** Configure Pod admission and scheduling (limits, node affinity, etc.)

**Type:** Concept

**Q:** Compare `nodeName`, `nodeSelector` and node affinity for placing Pods.

**A:**
- `nodeName`: binds the Pod directly to a node and bypasses the scheduler. Taints and resources are not checked by the scheduler.
- `nodeSelector`: simple exact label match. All labels must match.
- Node affinity: expressive rules (`In`, `NotIn`, `Exists`, `Gt`, `Lt`), with required (hard) or preferred (soft, weighted) rules.

Label a node: `kubectl label node node01 disktype=ssd`.

### WRK-038

**Objective:** Configure Pod admission and scheduling (limits, node affinity, etc.)

**Type:** YAML

**Q:** Require nodes with `disktype=ssd`, and prefer nodes with `zone=a`.

**A:**
```yaml
spec:
  affinity:
    nodeAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        nodeSelectorTerms:
        - matchExpressions:
          - key: disktype
            operator: In
            values: ["ssd"]
      preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 50
        preference:
          matchExpressions:
          - key: zone
            operator: In
            values: ["a"]
```
"IgnoredDuringExecution" means running Pods are not evicted if node labels change later. Multiple `nodeSelectorTerms` are ORed. Multiple `matchExpressions` in one term are ANDed.

### WRK-039

**Objective:** Configure Pod admission and scheduling (limits, node affinity, etc.)

**Type:** Command

**Q:** Taint a node so only GPU workloads run on it, then remove the taint. What are the taint effects?

**A:**
```bash
kubectl taint nodes node01 gpu=true:NoSchedule
kubectl taint nodes node01 gpu=true:NoSchedule-     # remove
kubectl describe node node01 | grep -i taints
```
Effects:
- `NoSchedule`: new Pods without a matching toleration are not scheduled.
- `PreferNoSchedule`: the scheduler tries to avoid the node.
- `NoExecute`: also evicts running Pods without a matching toleration.

A toleration allows a Pod onto a tainted node. It does not attract it there. Combine with node affinity to force placement.

### WRK-040

**Objective:** Configure Pod admission and scheduling (limits, node affinity, etc.)

**Type:** YAML

**Q:** Write tolerations for taint `gpu=true:NoSchedule`, and for a NoExecute taint where the Pod should stay for 60 seconds after it appears.

**A:**
```yaml
spec:
  tolerations:
  - key: "gpu"
    operator: "Equal"
    value: "true"
    effect: "NoSchedule"
  - key: "node.kubernetes.io/unreachable"
    operator: "Exists"
    effect: "NoExecute"
    tolerationSeconds: 60
```
`operator: Exists` matches any value for the key. A toleration with only `operator: Exists` and no key tolerates every taint.

### WRK-041

**Objective:** Configure Pod admission and scheduling (limits, node affinity, etc.)

**Type:** YAML

**Q:** Make sure no two `app=web` Pods run on the same node.

**A:**
```yaml
spec:
  affinity:
    podAntiAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
      - labelSelector:
          matchLabels:
            app: web
        topologyKey: kubernetes.io/hostname
```
`topologyKey` defines the "same place". `kubernetes.io/hostname` means same node. `topology.kubernetes.io/zone` means same zone. Use `podAffinity` to co-locate Pods instead.

### WRK-042

**Objective:** Configure Pod admission and scheduling (limits, node affinity, etc.)

**Type:** YAML

**Q:** Spread `app=web` Pods evenly across zones, allowing a difference of at most 1.

**A:**
```yaml
spec:
  topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: topology.kubernetes.io/zone
    whenUnsatisfiable: DoNotSchedule
    labelSelector:
      matchLabels:
        app: web
```
`whenUnsatisfiable: ScheduleAnyway` turns it into a soft preference.

### WRK-043

**Objective:** Configure Pod admission and scheduling (limits, node affinity, etc.)

**Type:** YAML

**Q:** Create a PriorityClass and use it in a Pod. What happens when a high-priority Pod cannot be scheduled?

**A:**
```yaml
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: high-priority
value: 1000000
globalDefault: false
preemptionPolicy: PreemptLowerPriority
description: "Critical workloads"
---
apiVersion: v1
kind: Pod
metadata:
  name: critical-app
spec:
  priorityClassName: high-priority
  containers:
  - name: app
    image: nginx:1.27
```
If no node fits, the scheduler may preempt (evict) lower-priority Pods to make room. `preemptionPolicy: Never` queues ahead of others without evicting. Built-in classes `system-cluster-critical` and `system-node-critical` are for system components.

### WRK-044

**Objective:** Configure Pod admission and scheduling (limits, node affinity, etc.)

**Type:** Concept

**Q:** What are admission controllers, and how do you enable one?

**A:**
Plugins in kube-apiserver that intercept requests after authentication and authorisation but before the object is stored. Mutating controllers run first and can change the object. Validating controllers run after and can reject it.

Examples: NamespaceLifecycle, LimitRanger, ResourceQuota, ServiceAccount, DefaultStorageClass, PodSecurity, NodeRestriction.

Enable more by editing `/etc/kubernetes/manifests/kube-apiserver.yaml`:
```
--enable-admission-plugins=NodeRestriction,LimitRanger
```

### WRK-045

**Objective:** Configure Pod admission and scheduling (limits, node affinity, etc.)

**Type:** Command

**Q:** Enforce the `restricted` Pod Security Standard on namespace `dev`, and warn on the `baseline` level.

**A:**
```bash
kubectl label ns dev pod-security.kubernetes.io/enforce=restricted
kubectl label ns dev pod-security.kubernetes.io/warn=baseline
```
- Levels: `privileged`, `baseline`, `restricted`.
- Modes: `enforce` (reject), `audit` (log), `warn` (warning to the user).

Pod Security Admission replaced PodSecurityPolicy, which was removed in v1.25.

## Services and Networking (20%)

### NET-001

**Objective:** Understand connectivity between Pods

**Type:** Concept

**Q:** What are the rules of the Kubernetes network model?

**A:**
- Every Pod gets its own IP address, unique across the cluster.
- Pods can reach all other Pods on any node without NAT.
- Agents on a node (kubelet, system daemons) can reach all Pods on that node.
- Containers in the same Pod share one network namespace and IP.

The CNI plugin implements these rules.

### NET-002

**Objective:** Understand connectivity between Pods

**Type:** Concept

**Q:** How do containers inside the same Pod communicate?

**A:**
Over `localhost`, because they share the Pod's network namespace (held by the pause/sandbox container). They must listen on different ports. They can also share files through a shared volume such as `emptyDir`.

### NET-003

**Objective:** Understand connectivity between Pods

**Type:** Concept

**Q:** Which three IP ranges exist in a cluster, and how do you find the Pod and Service CIDRs?

**A:**
- Node network: the real IPs of the machines.
- Pod network: set by `--pod-network-cidr` at kubeadm init and used by the CNI.
- Service network: virtual ClusterIPs, set by `--service-cluster-ip-range` on kube-apiserver (kubeadm default `10.96.0.0/12`).

They must not overlap.
```bash
kubectl get nodes -o jsonpath='{.items[*].spec.podCIDR}'
sudo grep service-cluster-ip-range /etc/kubernetes/manifests/kube-apiserver.yaml
kubectl cluster-info dump | grep -m1 -E 'cluster-cidr|service-cluster-ip-range'
```

### NET-004

**Objective:** Understand connectivity between Pods

**Type:** Command

**Q:** Test Pod-to-Pod connectivity from a temporary Pod.

**A:**
```bash
kubectl get pod web -o wide            # note the Pod IP
kubectl run tmp --rm -it --image=busybox:1.36 --restart=Never -- \
  wget -qO- -T 2 http://10.244.1.5:80
```
`--rm -it` deletes the Pod when the command exits. `-T 2` sets a short timeout.

### NET-005

**Objective:** Understand connectivity between Pods

**Type:** Concept

**Q:** What does kube-proxy do, and which proxy modes exist?

**A:**
kube-proxy runs as a DaemonSet on every node. It watches Services and EndpointSlices and programs node rules so traffic to a Service's ClusterIP or NodePort is forwarded to backend Pods.

Modes:
- `iptables`: the default on Linux.
- `nftables`: stable since v1.33 and the recommended mode for new clusters.
- `ipvs`: deprecated since v1.35 (planned to be off by default by v1.40).

Check the mode:
```bash
kubectl -n kube-system get cm kube-proxy -o jsonpath='{.data.config\.conf}' | grep mode
```
Some CNIs (for example Cilium) can replace kube-proxy entirely.

### NET-006

**Objective:** Understand connectivity between Pods

**Type:** Concept

**Q:** Do Pods talk to each other through Services or directly?

**A:**
Both are possible. Pod IPs change when Pods are recreated, so applications should use a Service name (stable DNS and virtual IP). The Service then load-balances to the current Pod IPs. Direct Pod IP access is mainly for testing, or through headless Services for stateful apps.

### NET-007

**Objective:** Define and enforce Network Policies

**Type:** Concept

**Q:** How does NetworkPolicy isolation work by default and once a policy selects a Pod?

**A:**
- With no policies, all traffic to and from Pods is allowed.
- When any policy selects a Pod for Ingress, that Pod only accepts ingress traffic that some policy allows. The same applies separately for Egress.
- Policies are additive (union). There are no deny rules.
- Return traffic for allowed connections is always allowed.
- Enforcement requires a CNI plugin that supports NetworkPolicy.

### NET-008

**Objective:** Define and enforce Network Policies

**Type:** YAML

**Q:** Write a default deny-all-ingress policy for namespace `prod`.

**A:**
```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
  namespace: prod
spec:
  podSelector: {}
  policyTypes:
  - Ingress
```
`podSelector: {}` selects every Pod in the namespace. No `ingress` rules means nothing is allowed in.

### NET-009

**Objective:** Define and enforce Network Policies

**Type:** YAML

**Q:** Write a policy that denies all ingress and all egress for every Pod in namespace `prod`.

**A:**
```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-all
  namespace: prod
spec:
  podSelector: {}
  policyTypes:
  - Ingress
  - Egress
```
This also blocks DNS. Add an egress rule for DNS (see NET-013) or name resolution fails.

### NET-010

**Objective:** Define and enforce Network Policies

**Type:** YAML

**Q:** Allow Pods labelled `role=frontend` to reach Pods labelled `app=api` on TCP 8080, in the same namespace.

**A:**
```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-allow-frontend
  namespace: prod
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          role: frontend
    ports:
    - protocol: TCP
      port: 8080
```
A `podSelector` alone inside `from` only matches Pods in the policy's own namespace.

### NET-011

**Objective:** Define and enforce Network Policies

**Type:** YAML

**Q:** In a NetworkPolicy `from` list, what is the difference between AND and OR for namespaceSelector and podSelector?

**A:**
AND: one list item containing both selectors (Pods with `role=client` in namespaces with `team=a`):
```yaml
ingress:
- from:
  - namespaceSelector:
      matchLabels:
        team: a
    podSelector:
      matchLabels:
        role: client
```
OR: two separate list items (any Pod in `team=a` namespaces, or any `role=client` Pod in this namespace):
```yaml
ingress:
- from:
  - namespaceSelector:
      matchLabels:
        team: a
  - podSelector:
      matchLabels:
        role: client
```
The only difference is the `-` before `podSelector`.

### NET-012

**Objective:** Define and enforce Network Policies

**Type:** YAML

**Q:** Allow ingress to `app=api` from any Pod in namespace `monitoring`, selecting the namespace by name.

**A:**
```yaml
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes:
  - Ingress
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: monitoring
```
Every namespace automatically has the label `kubernetes.io/metadata.name=<name>`.

### NET-013

**Objective:** Define and enforce Network Policies

**Type:** YAML

**Q:** With egress denied by default, allow Pods in `prod` to use cluster DNS.

**A:**
```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
  namespace: prod
spec:
  podSelector: {}
  policyTypes:
  - Egress
  egress:
  - to:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: kube-system
      podSelector:
        matchLabels:
          k8s-app: kube-dns
    ports:
    - protocol: UDP
      port: 53
    - protocol: TCP
      port: 53
```

### NET-014

**Objective:** Define and enforce Network Policies

**Type:** YAML

**Q:** Allow egress from `app=api` to the range `10.0.0.0/16` except `10.0.5.0/24`, on TCP 5432.

**A:**
```yaml
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes:
  - Egress
  egress:
  - to:
    - ipBlock:
        cidr: 10.0.0.0/16
        except:
        - 10.0.5.0/24
    ports:
    - protocol: TCP
      port: 5432
```
`ipBlock` is meant for cluster-external IPs. Pod IPs are better matched with selectors because they change.

### NET-015

**Objective:** Define and enforce Network Policies

**Type:** Command

**Q:** How do you inspect NetworkPolicies and test whether one allows traffic?

**A:**
```bash
kubectl get networkpolicy -A
kubectl describe networkpolicy api-allow-frontend -n prod

# test from a Pod with the allowed label
kubectl run t1 --rm -it -n prod --image=busybox:1.36 --labels=role=frontend --restart=Never -- \
  wget -qO- -T 2 http://api:8080

# test from a Pod without it (should time out)
kubectl run t2 --rm -it -n prod --image=busybox:1.36 --restart=Never -- \
  wget -qO- -T 2 http://api:8080
```

### NET-016

**Objective:** Use ClusterIP, NodePort, LoadBalancer service types and endpoints

**Type:** Concept

**Q:** Describe the four Service types.

**A:**
- ClusterIP (default): a virtual IP reachable only inside the cluster.
- NodePort: ClusterIP plus a port (30000-32767) opened on every node's IP.
- LoadBalancer: NodePort plus an external load balancer provisioned by a cloud controller or an add-on such as MetalLB.
- ExternalName: a DNS CNAME to an external name. No proxying and no selector.

A headless Service (`clusterIP: None`) is a ClusterIP Service without a virtual IP.

### NET-017

**Objective:** Use ClusterIP, NodePort, LoadBalancer service types and endpoints

**Type:** Concept

**Q:** What is the difference between `port`, `targetPort` and `nodePort` in a Service?

**A:**
- `port`: the port the Service listens on (ClusterIP:port).
- `targetPort`: the container port traffic is sent to. Can be a number or a named container port. Defaults to `port`.
- `nodePort`: the port opened on every node (NodePort and LoadBalancer only, range 30000-32767). Picked randomly if not set.

### NET-018

**Objective:** Use ClusterIP, NodePort, LoadBalancer service types and endpoints

**Type:** Command

**Q:** Expose Deployment `web` (container listens on 8080) as a NodePort Service on port 80.

**A:**
```bash
kubectl expose deployment web --name=web-svc --port=80 --target-port=8080 --type=NodePort
kubectl get svc web-svc
```
`kubectl expose` copies the Deployment's selector. It cannot set a fixed `nodePort`. Use `kubectl create service nodeport web --tcp=80:8080 --node-port=30080` (this sets selector `app=web`), or edit the YAML.

### NET-019

**Objective:** Use ClusterIP, NodePort, LoadBalancer service types and endpoints

**Type:** YAML

**Q:** Write a NodePort Service for `app=web` with port 80, targetPort 8080 and nodePort 30080.

**A:**
```yaml
apiVersion: v1
kind: Service
metadata:
  name: web-svc
spec:
  type: NodePort
  selector:
    app: web
  ports:
  - name: http
    port: 80
    targetPort: 8080
    nodePort: 30080
    protocol: TCP
```

### NET-020

**Objective:** Use ClusterIP, NodePort, LoadBalancer service types and endpoints

**Type:** Concept

**Q:** A LoadBalancer Service shows EXTERNAL-IP `<pending>` forever. Why?

**A:**
Nothing in the cluster provisions load balancers. A LoadBalancer Service needs a cloud controller manager (AWS, GCP, Azure) or an add-on such as MetalLB or kube-vip on bare metal. The Service still works as a NodePort and ClusterIP meanwhile.

### NET-021

**Objective:** Use ClusterIP, NodePort, LoadBalancer service types and endpoints

**Type:** YAML

**Q:** Write a headless Service for `app=db`. What does DNS return for it?

**A:**
```yaml
apiVersion: v1
kind: Service
metadata:
  name: db
spec:
  clusterIP: None
  selector:
    app: db
  ports:
  - port: 5432
```
DNS returns the IPs of the ready Pods directly (A records), not a single virtual IP. StatefulSets use headless Services to give each Pod a DNS name such as `db-0.db.<ns>.svc.cluster.local`.

### NET-022

**Objective:** Use ClusterIP, NodePort, LoadBalancer service types and endpoints

**Type:** YAML

**Q:** Make `external-db` inside the cluster resolve to `db.example.com`.

**A:**
```yaml
apiVersion: v1
kind: Service
metadata:
  name: external-db
spec:
  type: ExternalName
  externalName: db.example.com
```
CoreDNS answers with a CNAME. No ClusterIP, no selector, no proxying.

### NET-023

**Objective:** Use ClusterIP, NodePort, LoadBalancer service types and endpoints

**Type:** Concept

**Q:** What are Endpoints and EndpointSlices, and which should you use?

**A:**
They list the IPs and ports of the ready Pods behind a Service. The control plane updates them automatically for Services with a selector.

- EndpointSlice (`discovery.k8s.io/v1`): the current API. Scales by splitting large Services into multiple slices.
- Endpoints (`v1`): the legacy API, deprecated since v1.33. It still works but returns warnings.

```bash
kubectl get endpointslices -l kubernetes.io/service-name=web-svc
kubectl describe svc web-svc      # Endpoints line
```

### NET-024

**Objective:** Use ClusterIP, NodePort, LoadBalancer service types and endpoints

**Type:** YAML

**Q:** Create a Service `external-db` with no selector and point it manually at `10.0.0.50:5432`.

**A:**
```yaml
apiVersion: v1
kind: Service
metadata:
  name: external-db
spec:
  ports:
  - port: 5432
    targetPort: 5432
---
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: external-db-1
  labels:
    kubernetes.io/service-name: external-db
addressType: IPv4
ports:
- port: 5432
  protocol: TCP
endpoints:
- addresses: ["10.0.0.50"]
```
The `kubernetes.io/service-name` label links the slice to the Service.

### NET-025

**Objective:** Use ClusterIP, NodePort, LoadBalancer service types and endpoints

**Type:** Concept

**Q:** What do `externalTrafficPolicy: Local` and `sessionAffinity: ClientIP` do?

**A:**
- `externalTrafficPolicy: Cluster` (default): any node forwards to any Pod. Can add a hop and hides the client IP (SNAT).
- `externalTrafficPolicy: Local`: nodes only forward to Pods on the same node. Preserves the client source IP. Nodes without a local Pod drop the traffic.
- `sessionAffinity: ClientIP`: requests from the same client IP go to the same Pod (default timeout 3 hours).

### NET-026

**Objective:** Use ClusterIP, NodePort, LoadBalancer service types and endpoints

**Type:** Concept

**Q:** What is required when a Service exposes more than one port?

**A:**
Every port must have a unique `name`. The name is used in EndpointSlices and SRV records.
```yaml
ports:
- name: http
  port: 80
  targetPort: 8080
- name: metrics
  port: 9090
  targetPort: 9090
```

### NET-027

**Objective:** Use the Gateway API to manage Ingress traffic

**Type:** Concept

**Q:** What is the Gateway API, and how does it improve on Ingress?

**A:**
A set of CRDs in the `gateway.networking.k8s.io` group for routing traffic into the cluster. Compared with Ingress it is:
- Role-oriented: infrastructure, cluster operator and app developer own separate resources.
- More expressive in the core spec: header and query matching, traffic weights, redirects, rewrites, header changes, without vendor annotations.
- Multi-protocol: HTTP, gRPC, TLS, TCP, UDP routes.

Like Ingress, it needs an implementation (controller). The CRDs are installed separately from Kubernetes.

### NET-028

**Objective:** Use the Gateway API to manage Ingress traffic

**Type:** Concept

**Q:** Name the main Gateway API resources and who typically owns each.

**A:**
- GatewayClass: the type of gateway and which controller implements it. Owned by the infrastructure provider. Cluster-scoped.
- Gateway: an actual entry point with listeners (port, protocol, hostname, TLS). Owned by the cluster operator.
- HTTPRoute (also GRPCRoute, TLSRoute, TCPRoute): routing rules from a Gateway to Services. Owned by app developers.
- ReferenceGrant: allows a reference across namespaces (for example a Route in `app` to a Service in `backend`).

### NET-029

**Objective:** Use the Gateway API to manage Ingress traffic

**Type:** YAML

**Q:** Write a Gateway `web-gw` in namespace `infra` with an HTTP listener on port 80 that accepts Routes from all namespaces.

**A:**
```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: web-gw
  namespace: infra
spec:
  gatewayClassName: example-class
  listeners:
  - name: http
    protocol: HTTP
    port: 80
    allowedRoutes:
      namespaces:
        from: All
```
`allowedRoutes.namespaces.from` can be `Same` (default), `All` or `Selector`.

### NET-030

**Objective:** Use the Gateway API to manage Ingress traffic

**Type:** YAML

**Q:** Write an HTTPRoute for `shop.example.com` that sends `/api` to `api-svc:8080` and everything else to `web-svc:80`, attached to Gateway `infra/web-gw`.

**A:**
```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: shop
  namespace: app
spec:
  parentRefs:
  - name: web-gw
    namespace: infra
  hostnames:
  - "shop.example.com"
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /api
    backendRefs:
    - name: api-svc
      port: 8080
  - backendRefs:
    - name: web-svc
      port: 80
```
Path match types: `PathPrefix`, `Exact`, `RegularExpression`.

### NET-031

**Objective:** Use the Gateway API to manage Ingress traffic

**Type:** YAML

**Q:** Send 90% of traffic to `web-v1` and 10% to `web-v2` (canary) with an HTTPRoute.

**A:**
```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: web-canary
spec:
  parentRefs:
  - name: web-gw
  rules:
  - backendRefs:
    - name: web-v1
      port: 80
      weight: 90
    - name: web-v2
      port: 80
      weight: 10
```
Weights are relative, not percentages. A weight of 0 sends no traffic to that backend.

### NET-032

**Objective:** Use the Gateway API to manage Ingress traffic

**Type:** YAML

**Q:** Add an HTTPS listener to a Gateway that terminates TLS using Secret `shop-tls`.

**A:**
```yaml
spec:
  gatewayClassName: example-class
  listeners:
  - name: https
    protocol: HTTPS
    port: 443
    hostname: shop.example.com
    tls:
      mode: Terminate
      certificateRefs:
      - kind: Secret
        name: shop-tls
```
Create the Secret first: `kubectl create secret tls shop-tls --cert=tls.crt --key=tls.key -n <gateway-namespace>`.

### NET-033

**Objective:** Use the Gateway API to manage Ingress traffic

**Type:** YAML

**Q:** Redirect all HTTP requests on listener `http` to HTTPS with an HTTPRoute.

**A:**
```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: http-to-https
  namespace: infra
spec:
  parentRefs:
  - name: web-gw
    sectionName: http
  hostnames:
  - "shop.example.com"
  rules:
  - filters:
    - type: RequestRedirect
      requestRedirect:
        scheme: https
        statusCode: 301
```
`sectionName` attaches the Route to one specific listener. Other built-in filters: `URLRewrite`, `RequestHeaderModifier`, `ResponseHeaderModifier`, `RequestMirror`.

### NET-034

**Objective:** Use the Gateway API to manage Ingress traffic

**Type:** YAML

**Q:** An HTTPRoute in namespace `app` must reference Service `api-svc` in namespace `backend`. What else do you need?

**A:**
A ReferenceGrant in the target namespace (`backend`):
```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata:
  name: allow-app-routes
  namespace: backend
spec:
  from:
  - group: gateway.networking.k8s.io
    kind: HTTPRoute
    namespace: app
  to:
  - group: ""
    kind: Service
```
Without it, the Route's `ResolvedRefs` condition is False with reason `RefNotPermitted`. Check the served version with `kubectl api-resources | grep -i referencegrant`.

### NET-035

**Objective:** Use the Gateway API to manage Ingress traffic

**Type:** Command

**Q:** How do you inspect Gateway API resources and check whether a Route is working?

**A:**
```bash
kubectl get gatewayclass
kubectl get gateway -A
kubectl get httproute -A
kubectl describe gateway web-gw -n infra       # Accepted, Programmed, listener status, address
kubectl describe httproute shop -n app         # per-parent Accepted and ResolvedRefs
kubectl get crd | grep gateway.networking.k8s.io
```

### NET-036

**Objective:** Know how to use Ingress controllers and Ingress resources

**Type:** Concept

**Q:** What is the difference between an Ingress resource and an Ingress controller?

**A:**
- Ingress resource: rules for routing external HTTP(S) traffic by host and path to Services.
- Ingress controller: a running proxy (for example NGINX-based, Traefik, HAProxy, Contour) that reads Ingress resources and implements them.

Without a controller, Ingress resources do nothing. `spec.ingressClassName` selects which controller handles an Ingress. List classes with `kubectl get ingressclass`.

The Ingress API is stable but feature-frozen. New features go into the Gateway API.

### NET-037

**Objective:** Know how to use Ingress controllers and Ingress resources

**Type:** Command

**Q:** Create an Ingress imperatively for `shop.example.com` with `/api` (prefix) to `api-svc:8080` and `/` (prefix) to `web-svc:80`.

**A:**
```bash
kubectl create ingress shop --class=nginx \
  --rule="shop.example.com/api*=api-svc:8080" \
  --rule="shop.example.com/*=web-svc:80"
```
A trailing `*` makes the path `Prefix`. Without it the path is `Exact`. Add TLS with `--rule="shop.example.com/*=web-svc:80,tls=shop-tls"`.

### NET-038

**Objective:** Know how to use Ingress controllers and Ingress resources

**Type:** YAML

**Q:** Write the Ingress for `shop.example.com` with `/api` to `api-svc:8080` and `/` to `web-svc:80`.

**A:**
```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
  namespace: app
spec:
  ingressClassName: nginx
  rules:
  - host: shop.example.com
    http:
      paths:
      - path: /api
        pathType: Prefix
        backend:
          service:
            name: api-svc
            port:
              number: 8080
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web-svc
            port:
              number: 80
```
The backend Services must be in the same namespace as the Ingress.

### NET-039

**Objective:** Know how to use Ingress controllers and Ingress resources

**Type:** Concept

**Q:** Explain the three Ingress `pathType` values.

**A:**
- `Exact`: matches the URL path exactly (case-sensitive).
- `Prefix`: matches by path elements split on `/`. `/foo` matches `/foo` and `/foo/bar`, but not `/foobar`.
- `ImplementationSpecific`: matching is up to the IngressClass controller.

When several paths match, the longest matching path wins. `Exact` beats `Prefix` for equal length.

### NET-040

**Objective:** Know how to use Ingress controllers and Ingress resources

**Type:** YAML

**Q:** Add TLS for `shop.example.com` to an Ingress using Secret `shop-tls`.

**A:**
```bash
kubectl create secret tls shop-tls --cert=tls.crt --key=tls.key -n app
```
```yaml
spec:
  ingressClassName: nginx
  tls:
  - hosts:
    - shop.example.com
    secretName: shop-tls
  rules:
  - host: shop.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web-svc
            port:
              number: 80
```
The Secret must be in the same namespace as the Ingress.

### NET-041

**Objective:** Know how to use Ingress controllers and Ingress resources

**Type:** YAML

**Q:** How do you make an IngressClass the default, and set a default backend for unmatched requests?

**A:**
```yaml
apiVersion: networking.k8s.io/v1
kind: IngressClass
metadata:
  name: nginx
  annotations:
    ingressclass.kubernetes.io/is-default-class: "true"
spec:
  controller: k8s.io/ingress-nginx
```
Ingresses without `ingressClassName` then use this class. Default backend in an Ingress:
```yaml
spec:
  defaultBackend:
    service:
      name: fallback-svc
      port:
        number: 80
```

### NET-042

**Objective:** Know how to use Ingress controllers and Ingress resources

**Type:** YAML

**Q:** The app expects requests at `/`, but the Ingress exposes it at `/app`. How do you rewrite the path with the NGINX Ingress controller?

**A:**
Controller-specific annotation:
```yaml
metadata:
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /
spec:
  ingressClassName: nginx
  rules:
  - http:
      paths:
      - path: /app
        pathType: Prefix
        backend:
          service:
            name: app-svc
            port:
              number: 80
```
Annotations only work with the controller that defines them. The Gateway API offers the same as a standard `URLRewrite` filter.

### NET-043

**Objective:** Understand and use CoreDNS

**Type:** Concept

**Q:** How is CoreDNS deployed in a kubeadm cluster?

**A:**
- Deployment `coredns` in `kube-system` (usually 2 replicas), Pods labelled `k8s-app=kube-dns`.
- Service `kube-dns` in `kube-system` (ClusterIP `10.96.0.10` with the kubeadm default Service CIDR).
- Configuration in ConfigMap `coredns` (key `Corefile`).
- The kubelet writes the kube-dns ClusterIP into each Pod's `/etc/resolv.conf` (kubelet settings `clusterDNS` and `clusterDomain`).

### NET-044

**Objective:** Understand and use CoreDNS

**Type:** Concept

**Q:** What DNS names does Kubernetes create for Services and Pods?

**A:**
- Service: `<service>.<namespace>.svc.cluster.local` (A record to the ClusterIP).
- Headless Service: same name, A records for each ready Pod IP.
- StatefulSet Pod behind a headless Service: `<pod>.<service>.<namespace>.svc.cluster.local` (for example `db-0.db.prod.svc.cluster.local`).
- Pod by IP: `10-244-1-5.<namespace>.pod.cluster.local`.
- Named Service port: SRV record `_<port-name>._<protocol>.<service>.<namespace>.svc.cluster.local`.

### NET-045

**Objective:** Understand and use CoreDNS

**Type:** Concept

**Q:** What does a Pod's `/etc/resolv.conf` look like, and why does `web` resolve only within the same namespace?

**A:**
```
nameserver 10.96.0.10
search prod.svc.cluster.local svc.cluster.local cluster.local
options ndots:5
```
Short names are tried with each search suffix in order, starting with the Pod's own namespace. So `web` finds `web.prod.svc.cluster.local`. To reach another namespace use `web.other` or the full name.

### NET-046

**Objective:** Understand and use CoreDNS

**Type:** Command

**Q:** Test DNS resolution of a Service from inside the cluster.

**A:**
```bash
kubectl run dns-test --rm -it --image=busybox:1.28 --restart=Never -- nslookup web.prod
kubectl run dns-test --rm -it --image=busybox:1.28 --restart=Never -- nslookup kubernetes.default
kubectl exec -it web-pod -- cat /etc/resolv.conf
```
`busybox:1.28` is often used because `nslookup` in some newer busybox builds behaves unreliably.

### NET-047

**Objective:** Understand and use CoreDNS

**Type:** YAML

**Q:** What does the default Corefile contain, and what do its main plugins do?

**A:**
```
.:53 {
    errors
    health {
       lameduck 5s
    }
    ready
    kubernetes cluster.local in-addr.arpa ip6.arpa {
       pods insecure
       fallthrough in-addr.arpa ip6.arpa
       ttl 30
    }
    prometheus :9153
    forward . /etc/resolv.conf {
       max_concurrent 1000
    }
    cache 30
    loop
    reload
    loadbalance
}
```
- `kubernetes`: answers for cluster names in `cluster.local`.
- `forward`: sends other queries to upstream resolvers (the node's resolv.conf).
- `cache`: caches answers (seconds).
- `loop`: detects forwarding loops and stops CoreDNS.
- `reload`: reloads the Corefile automatically when the ConfigMap changes.

### NET-048

**Objective:** Understand and use CoreDNS

**Type:** YAML

**Q:** Make CoreDNS forward queries for `corp.internal` to `10.10.0.53`.

**A:**
Add a server block to the Corefile:
```bash
kubectl -n kube-system edit configmap coredns
```
```
corp.internal:53 {
    errors
    cache 30
    forward . 10.10.0.53
}
```
The `reload` plugin applies the change after a short delay. To force it: `kubectl -n kube-system rollout restart deployment coredns`.

### NET-049

**Objective:** Understand and use CoreDNS

**Type:** YAML

**Q:** What Pod `dnsPolicy` values exist? Write a Pod with fully custom DNS settings.

**A:**
- `ClusterFirst` (default): use cluster DNS, forward the rest upstream.
- `Default`: inherit the node's DNS config.
- `ClusterFirstWithHostNet`: use cluster DNS for Pods with `hostNetwork: true`.
- `None`: ignore everything and use `dnsConfig` only.

```yaml
spec:
  dnsPolicy: "None"
  dnsConfig:
    nameservers:
    - 10.96.0.10
    searches:
    - prod.svc.cluster.local
    options:
    - name: ndots
      value: "2"
```

### NET-050

**Objective:** Understand and use CoreDNS

**Type:** Command

**Q:** Where is the cluster domain configured, and how do you check it?

**A:**
In two places that must agree:
- kubelet: `clusterDomain` and `clusterDNS` in `/var/lib/kubelet/config.yaml`.
- CoreDNS: the zone in the `kubernetes` plugin line of the Corefile.

```bash
sudo grep -A2 -E 'clusterDNS|clusterDomain' /var/lib/kubelet/config.yaml
kubectl -n kube-system get cm coredns -o yaml | grep kubernetes
```

## Storage (10%)

### STO-001

**Objective:** Implement storage classes and dynamic volume provisioning

**Type:** Concept

**Q:** What is a StorageClass, and what does it enable?

**A:**
A cluster-scoped object that describes a type of storage: which provisioner (usually a CSI driver) creates volumes, with which parameters, reclaim policy and binding mode.

It enables dynamic provisioning: when a PVC names a StorageClass, the provisioner creates a matching PV automatically, so admins do not have to pre-create PVs.

### STO-002

**Objective:** Implement storage classes and dynamic volume provisioning

**Type:** YAML

**Q:** Write a default StorageClass `fast` that waits for a consumer, allows expansion and deletes volumes on release.

**A:**
```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast
  annotations:
    storageclass.kubernetes.io/is-default-class: "true"
provisioner: ebs.csi.aws.com
parameters:
  type: gp3
reclaimPolicy: Delete
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
```
`parameters` depend on the provisioner. `provisioner`, `parameters` and `reclaimPolicy` cannot be changed after creation.

### STO-003

**Objective:** Implement storage classes and dynamic volume provisioning

**Type:** Concept

**Q:** Compare `volumeBindingMode: Immediate` and `WaitForFirstConsumer`.

**A:**
- `Immediate` (default): the PV is provisioned and bound as soon as the PVC is created. It may land in a zone or node where the Pod cannot run.
- `WaitForFirstConsumer`: provisioning and binding wait until a Pod using the PVC is scheduled. The volume is created where the Pod runs, respecting node selectors, affinity and topology.

With `WaitForFirstConsumer`, a PVC stays `Pending` until a Pod uses it. That is normal.

### STO-004

**Objective:** Implement storage classes and dynamic volume provisioning

**Type:** Command

**Q:** How do you see the default StorageClass and change which class is default?

**A:**
```bash
kubectl get storageclass        # default shows "(default)" after its name

kubectl patch storageclass standard -p \
  '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"false"}}}'
kubectl patch storageclass fast -p \
  '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"true"}}}'
```
Avoid having two defaults. Unset the old one first.

### STO-005

**Objective:** Implement storage classes and dynamic volume provisioning

**Type:** Concept

**Q:** What happens when a PVC omits `storageClassName`, versus setting it to `""`?

**A:**
- Omitted: the DefaultStorageClass admission plugin fills in the default class, so the PVC is dynamically provisioned.
- `storageClassName: ""`: no dynamic provisioning. The PVC binds only to a PV that also has no class.
- A named class: binds to a PV of that class, or provisions one if the class has a provisioner.

### STO-006

**Objective:** Implement storage classes and dynamic volume provisioning

**Type:** YAML

**Q:** Write a StorageClass for pre-created local volumes, which cannot be provisioned dynamically.

**A:**
```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: local-storage
provisioner: kubernetes.io/no-provisioner
volumeBindingMode: WaitForFirstConsumer
```
`kubernetes.io/no-provisioner` means PVs must be created manually. `WaitForFirstConsumer` lets the scheduler pick a node first, then bind the local PV on that node.

### STO-007

**Objective:** Implement storage classes and dynamic volume provisioning

**Type:** Concept

**Q:** Walk through dynamic provisioning from PVC to mounted volume.

**A:**
1. A user creates a PVC that names a StorageClass (or uses the default).
2. With `WaitForFirstConsumer`, a Pod using the PVC is scheduled first.
3. The class's provisioner (CSI driver) creates the backing disk and a PV object.
4. The PV is bound to the PVC.
5. The kubelet (through the CSI node plugin) attaches and mounts it into the Pod.

The new PV inherits the StorageClass's `reclaimPolicy` (default `Delete`).

### STO-008

**Objective:** Configure volume types, access modes and reclaim policies

**Type:** Concept

**Q:** Explain the four volume access modes.

**A:**
- `ReadWriteOnce` (RWO): read-write by a single node. Several Pods on that same node can use it.
- `ReadOnlyMany` (ROX): read-only by many nodes.
- `ReadWriteMany` (RWX): read-write by many nodes (for example NFS or CephFS).
- `ReadWriteOncePod` (RWOP): read-write by a single Pod in the whole cluster. CSI volumes only.

Which modes are possible depends on the storage backend.

### STO-009

**Objective:** Configure volume types, access modes and reclaim policies

**Type:** Concept

**Q:** Explain the PV reclaim policies.

**A:**
What happens to the PV and its data after its PVC is deleted:
- `Retain`: the PV becomes `Released` and the data is kept. An admin must clean up or reuse it manually.
- `Delete`: the PV and the backing storage are deleted. Default for dynamically provisioned volumes.
- `Recycle`: deprecated (basic `rm -rf`). Do not use.

### STO-010

**Objective:** Configure volume types, access modes and reclaim policies

**Type:** Command

**Q:** Change the reclaim policy of PV `pv-data` to Retain so its data survives PVC deletion.

**A:**
```bash
kubectl patch pv pv-data -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}'
kubectl get pv pv-data
```
This works on dynamically provisioned PVs too, even though the StorageClass says `Delete`.

### STO-011

**Objective:** Configure volume types, access modes and reclaim policies

**Type:** Concept

**Q:** Group common volume types into ephemeral and persistent.

**A:**
Ephemeral (live and die with the Pod):
- `emptyDir`: scratch space, shared between containers in the Pod.
- `configMap`, `secret`, `downwardAPI`, `projected`: inject config and metadata as files.
- Generic ephemeral volumes: a per-Pod PVC created from a template.

Persistent (outlive the Pod):
- `persistentVolumeClaim`: the standard way to use a PV.
- `hostPath`: a directory on the node. Tied to one node and a security risk.
- `local`: a local disk exposed as a PV with node affinity.
- CSI-backed volumes: cloud disks, NFS, Ceph and so on.

### STO-012

**Objective:** Configure volume types, access modes and reclaim policies

**Type:** YAML

**Q:** Share a scratch directory between two containers in one Pod, backed by memory and limited to 64Mi.

**A:**
```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shared
spec:
  containers:
  - name: writer
    image: busybox:1.36
    command: ["sh", "-c", "while true; do date >> /data/log; sleep 5; done"]
    volumeMounts:
    - name: scratch
      mountPath: /data
  - name: reader
    image: busybox:1.36
    command: ["sh", "-c", "tail -F /data/log"]
    volumeMounts:
    - name: scratch
      mountPath: /data
  volumes:
  - name: scratch
    emptyDir:
      medium: Memory
      sizeLimit: 64Mi
```
Without `medium: Memory`, emptyDir uses node disk. Data is deleted when the Pod is removed from the node (not when a container restarts).

### STO-013

**Objective:** Configure volume types, access modes and reclaim policies

**Type:** YAML

**Q:** Mount the node directory `/var/data` into a Pod, creating it if missing.

**A:**
```yaml
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    volumeMounts:
    - name: host-data
      mountPath: /data
  volumes:
  - name: host-data
    hostPath:
      path: /var/data
      type: DirectoryOrCreate
```
Other `type` values: `Directory`, `File`, `FileOrCreate`, `Socket`. Data stays on that node only.

### STO-014

**Objective:** Configure volume types, access modes and reclaim policies

**Type:** Concept

**Q:** What does `volumeMode` control?

**A:**
- `Filesystem` (default): the volume is formatted and mounted as a directory (`volumeMounts`).
- `Block`: the volume is given to the container as a raw block device (`volumeDevices` with `devicePath`), for apps such as databases that manage their own disk format.

PV and PVC `volumeMode` must match for binding.

### STO-015

**Objective:** Configure volume types, access modes and reclaim policies

**Type:** YAML

**Q:** Write a `local` PersistentVolume on `node01` at `/mnt/disks/ssd1`.

**A:**
```yaml
apiVersion: v1
kind: PersistentVolume
metadata:
  name: local-pv-node01
spec:
  capacity:
    storage: 10Gi
  accessModes:
  - ReadWriteOnce
  persistentVolumeReclaimPolicy: Retain
  storageClassName: local-storage
  local:
    path: /mnt/disks/ssd1
  nodeAffinity:
    required:
      nodeSelectorTerms:
      - matchExpressions:
        - key: kubernetes.io/hostname
          operator: In
          values: ["node01"]
```
`local` volumes require `nodeAffinity`. Pods using this PV are scheduled only on `node01`.

### STO-016

**Objective:** Manage persistent volumes and persistent volume claims

**Type:** Concept

**Q:** What is the difference between a PersistentVolume and a PersistentVolumeClaim?

**A:**
- PersistentVolume (PV): a piece of storage in the cluster, created by an admin or a provisioner. Cluster-scoped.
- PersistentVolumeClaim (PVC): a user's request for storage (size, access mode, class). Namespaced.

The control plane binds a PVC to one matching PV (one-to-one). Pods reference the PVC, never the PV directly.

### STO-017

**Objective:** Manage persistent volumes and persistent volume claims

**Type:** YAML

**Q:** Write a static PV `pv-log` of 1Gi, RWO, Retain, using hostPath `/pv/log`, with no StorageClass.

**A:**
```yaml
apiVersion: v1
kind: PersistentVolume
metadata:
  name: pv-log
spec:
  capacity:
    storage: 1Gi
  accessModes:
  - ReadWriteOnce
  persistentVolumeReclaimPolicy: Retain
  storageClassName: ""
  hostPath:
    path: /pv/log
```
There is no imperative `kubectl create` command for PVs or PVCs. Write the YAML.

### STO-018

**Objective:** Manage persistent volumes and persistent volume claims

**Type:** YAML

**Q:** Write a PVC `claim-log` requesting 500Mi RWO that binds to the static PV `pv-log`.

**A:**
```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: claim-log
  namespace: default
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 500Mi
  storageClassName: ""
  volumeName: pv-log
```
`volumeName` pre-binds to a specific PV. Without it, any matching PV can be chosen. The PVC will show the PV's full capacity (1Gi), not 500Mi.

### STO-019

**Objective:** Manage persistent volumes and persistent volume claims

**Type:** YAML

**Q:** Mount PVC `claim-log` into a Pod at `/log`.

**A:**
```yaml
apiVersion: v1
kind: Pod
metadata:
  name: logger
spec:
  containers:
  - name: app
    image: nginx:1.27
    volumeMounts:
    - name: log-vol
      mountPath: /log
  volumes:
  - name: log-vol
    persistentVolumeClaim:
      claimName: claim-log
```
The Pod and PVC must be in the same namespace.

### STO-020

**Objective:** Manage persistent volumes and persistent volume claims

**Type:** Concept

**Q:** What must match for a PVC to bind to an existing PV?

**A:**
- `storageClassName` is the same (both empty counts as a match).
- The PV supports all access modes the PVC requests.
- PV capacity is greater than or equal to the request.
- `volumeMode` is the same.
- The PVC `selector` (if any) matches the PV's labels.
- The PV is `Available` (not bound to another claim).

### STO-021

**Objective:** Manage persistent volumes and persistent volume claims

**Type:** Command

**Q:** A PV with `Retain` is `Released` after its PVC was deleted. How do you make it bindable again?

**A:**
Remove the old claim reference (after cleaning the data if needed):
```bash
kubectl patch pv pv-log --type json -p '[{"op":"remove","path":"/spec/claimRef"}]'
kubectl get pv pv-log      # STATUS becomes Available
```
PV phases: `Available`, `Bound`, `Released`, `Failed`.

### STO-022

**Objective:** Manage persistent volumes and persistent volume claims

**Type:** Command

**Q:** Expand PVC `data` from 10Gi to 20Gi.

**A:**
```bash
kubectl patch pvc data -p '{"spec":{"resources":{"requests":{"storage":"20Gi"}}}}'
kubectl get pvc data -w
kubectl describe pvc data      # check resize conditions and events
```
Requirements: the StorageClass has `allowVolumeExpansion: true`, and the driver supports expansion. PVCs can only grow, never shrink.

### STO-023

**Objective:** Manage persistent volumes and persistent volume claims

**Type:** Concept

**Q:** You delete a PVC but it stays in `Terminating`. Why?

**A:**
Storage object in use protection. The PVC has the finalizer `kubernetes.io/pvc-protection` and is not removed while any Pod still uses it. Delete (or finish) the Pods using it and the PVC is removed. PVs have a similar `kubernetes.io/pv-protection` finalizer while bound.

### STO-024

**Objective:** Manage persistent volumes and persistent volume claims

**Type:** Command

**Q:** How do you inspect PVs and PVCs and find which PV a PVC is bound to?

**A:**
```bash
kubectl get pv
kubectl get pvc -A
kubectl describe pvc data -n app                   # events explain Pending
kubectl get pvc data -n app -o jsonpath='{.spec.volumeName}'
kubectl get pv -o custom-columns=NAME:.metadata.name,CLAIM:.spec.claimRef.name,STATUS:.status.phase
```

### STO-025

**Objective:** Manage persistent volumes and persistent volume claims

**Type:** Concept

**Q:** A PVC is stuck in `Pending`. What are the common causes?

**A:**
- No PV matches (size, access mode, class or volumeMode mismatch).
- No StorageClass given and no default StorageClass exists.
- The StorageClass name is misspelled or does not exist.
- `WaitForFirstConsumer` and no Pod uses the PVC yet (normal).
- The provisioner (CSI controller) is not running or is failing.

Always start with `kubectl describe pvc <name>` and read the events.

### STO-026

**Objective:** Manage persistent volumes and persistent volume claims

**Type:** YAML

**Q:** Give each Pod of a StatefulSet its own 1Gi PVC.

**A:**
```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: db
spec:
  serviceName: db
  replicas: 3
  selector:
    matchLabels:
      app: db
  template:
    metadata:
      labels:
        app: db
    spec:
      containers:
      - name: db
        image: postgres:16
        volumeMounts:
        - name: data
          mountPath: /var/lib/postgresql/data
  volumeClaimTemplates:
  - metadata:
      name: data
    spec:
      accessModes: ["ReadWriteOnce"]
      storageClassName: fast
      resources:
        requests:
          storage: 1Gi
```
PVCs are named `<template>-<pod>`: `data-db-0`, `data-db-1`, `data-db-2`.

## Troubleshooting (30%)

### TRB-001

**Objective:** Troubleshoot clusters and nodes

**Type:** Command

**Q:** What are your first commands when a node seems unhealthy?

**A:**
```bash
kubectl get nodes -o wide
kubectl describe node node01
```
In `describe node`, read: Conditions, Taints, Allocated resources, and Events at the bottom.

### TRB-002

**Objective:** Troubleshoot clusters and nodes

**Type:** Concept

**Q:** What node conditions exist, and what does `Ready=Unknown` mean?

**A:**
- `Ready`: True means healthy. False means the kubelet reports a problem.
- `MemoryPressure`, `DiskPressure`, `PIDPressure`: True means the node is low on that resource and may evict Pods.
- `NetworkUnavailable`: set by some network plugins.

`Ready=Unknown` means the control plane stopped receiving kubelet heartbeats. The node controller then taints the node with `node.kubernetes.io/unreachable`, and Pods are evicted after their toleration period (300 seconds by default).

### TRB-003

**Objective:** Troubleshoot clusters and nodes

**Type:** Concept

**Q:** List common causes of a node being `NotReady`.

**A:**
- kubelet stopped, disabled or crash-looping (bad config or flags).
- Container runtime (containerd) stopped or misconfigured.
- CNI plugin missing or broken.
- Expired or wrong kubelet certificates or kubeconfig.
- Node cannot reach the API server (network, firewall, wrong address).
- Resource exhaustion (disk full, memory pressure).
- Swap enabled or cgroup v1 node with default kubelet settings.

### TRB-004

**Objective:** Troubleshoot clusters and nodes

**Type:** Command

**Q:** On a NotReady node, how do you check and fix the kubelet service?

**A:**
```bash
sudo systemctl status kubelet
sudo journalctl -u kubelet --no-pager | tail -50
sudo journalctl -u kubelet -f
sudo systemctl enable --now kubelet
sudo systemctl restart kubelet
```
After editing kubelet config or unit files, run `sudo systemctl daemon-reload` before restarting.

### TRB-005

**Objective:** Troubleshoot clusters and nodes

**Type:** Command

**Q:** Where is the kubelet configured on a kubeadm node, and how do you find all its config sources?

**A:**
```bash
systemctl cat kubelet       # unit file plus drop-in (10-kubeadm.conf)
ps aux | grep kubelet       # actual running flags
```
Key files:
- `/var/lib/kubelet/config.yaml`: KubeletConfiguration (clusterDNS, staticPodPath, cgroupDriver, eviction settings).
- `/etc/kubernetes/kubelet.conf`: kubeconfig used to talk to the API server.
- `/var/lib/kubelet/kubeadm-flags.env`: extra flags written by kubeadm.
- `/etc/default/kubelet` (Debian/Ubuntu): user-supplied extra args.

### TRB-006

**Objective:** Troubleshoot clusters and nodes

**Type:** Command

**Q:** How do you check that the container runtime on a node is healthy?

**A:**
```bash
sudo systemctl status containerd
sudo journalctl -u containerd --no-pager | tail -30
sudo crictl info
sudo crictl ps
```
If crictl cannot connect, check `/etc/crictl.yaml` and that the socket exists: `/run/containerd/containerd.sock`.

### TRB-007

**Objective:** Troubleshoot clusters and nodes

**Type:** Concept

**Q:** Why are Pods on a node showing `Evicted`, and how do you clean them up?

**A:**
The kubelet evicts Pods when node resources cross eviction thresholds. Default hard thresholds on Linux include `memory.available<100Mi`, `nodefs.available<10%`, `imagefs.available<15%` and `nodefs.inodesFree<5%`. The node gets a matching condition and taint (for example `DiskPressure`).

Evicted Pods remain with phase `Failed`. Clean up:
```bash
kubectl get pods -A --field-selector=status.phase=Failed
kubectl delete pods -A --field-selector=status.phase=Failed
```
Fix the root cause (free disk, set requests and limits, add capacity).

### TRB-008

**Objective:** Troubleshoot clusters and nodes

**Type:** Command

**Q:** The kubelet log shows certificate errors. How do you check the kubelet's client certificate?

**A:**
```bash
sudo openssl x509 -in /var/lib/kubelet/pki/kubelet-client-current.pem -noout -subject -dates
sudo grep -E 'server|certificate|client' /etc/kubernetes/kubelet.conf
```
Check the expiry date, and that `kubelet.conf` points to the right API server address and CA.

### TRB-009

**Objective:** Troubleshoot clusters and nodes

**Type:** Concept

**Q:** A node shows `Ready,SchedulingDisabled`. What does that mean and how do you fix it?

**A:**
The node is cordoned (`spec.unschedulable: true`), usually from `kubectl cordon` or `kubectl drain`. Existing Pods keep running, but no new Pods are scheduled there.

Fix: `kubectl uncordon node01`.

### TRB-010

**Objective:** Troubleshoot clusters and nodes

**Type:** Command

**Q:** List all Pods running on node `node01`.

**A:**
```bash
kubectl get pods -A -o wide --field-selector spec.nodeName=node01
```

### TRB-011

**Objective:** Troubleshoot clusters and nodes

**Type:** Concept

**Q:** The kubelet log says `connection refused` to `https://<ip>:6444`. What is the likely fix?

**A:**
The kubelet's kubeconfig points to the wrong API server port or address (the API server listens on 6443). Fix the `server:` line in `/etc/kubernetes/kubelet.conf`, then `sudo systemctl restart kubelet`.

Other common config mistakes found in kubelet logs: wrong CA file path, wrong `staticPodPath`, a cgroup driver mismatch with containerd, or a typo in `/var/lib/kubelet/config.yaml`.

### TRB-012

**Objective:** Troubleshoot clusters and nodes

**Type:** Command

**Q:** How do node heartbeats work, and how do you check them?

**A:**
Each kubelet renews a Lease object in namespace `kube-node-lease` (every 10 seconds by default) and periodically updates its node status. If renewals stop, the node controller marks the node `Unknown`.
```bash
kubectl get lease -n kube-node-lease
kubectl get lease node01 -n kube-node-lease -o jsonpath='{.spec.renewTime}'
```

### TRB-013

**Objective:** Troubleshoot cluster components

**Type:** Concept

**Q:** How do control plane components run in a kubeadm cluster?

**A:**
- kube-apiserver, etcd, kube-controller-manager and kube-scheduler run as static Pods. The kubelet starts them from manifests in `/etc/kubernetes/manifests/`. They appear in `kube-system` as mirror Pods named `<component>-<node-name>`.
- kube-proxy runs as a DaemonSet.
- CoreDNS runs as a Deployment.
- The kubelet and the container runtime run as systemd services, not Pods.

### TRB-014

**Objective:** Troubleshoot cluster components

**Type:** Concept

**Q:** Map symptoms to the failing control plane component.

**A:**
- kubectl gets `connection refused` or times out: kube-apiserver down (or etcd down, which stops the API server).
- New Pods stay `Pending` with no node assigned and no scheduler events: kube-scheduler.
- Deployments do not create ReplicaSets or Pods, scaling does nothing, dead nodes are not marked NotReady: kube-controller-manager.
- Service ClusterIPs do not forward traffic: kube-proxy.
- Name resolution fails inside Pods: CoreDNS.

### TRB-015

**Objective:** Troubleshoot cluster components

**Type:** Command

**Q:** kubectl does not work because the API server is down. How do you see why?

**A:**
Go to the control plane node and bypass kubectl:
```bash
sudo crictl ps -a | grep kube-apiserver
sudo crictl logs <container-id>
sudo ls /var/log/pods/ | grep apiserver
sudo tail -50 /var/log/containers/kube-apiserver-*.log
sudo journalctl -u kubelet | grep -i apiserver | tail -20
```
If no container appears at all, the manifest may be invalid YAML. The kubelet log will say so.

### TRB-016

**Objective:** Troubleshoot cluster components

**Type:** Concept

**Q:** What are typical mistakes in `/etc/kubernetes/manifests/kube-apiserver.yaml`, and how do you confirm the fix?

**A:**
Typical mistakes:
- A misspelled flag or wrong value.
- Wrong `--etcd-servers` address or port (should be `https://127.0.0.1:2379`).
- A wrong certificate path, or a path that is not mounted into the Pod by a `hostPath` volume.
- Broken YAML indentation.

After saving, the kubelet recreates the Pod automatically (can take up to a minute). Watch with `watch sudo crictl ps`, then test `kubectl get nodes`.

### TRB-017

**Objective:** Troubleshoot cluster components

**Type:** Command

**Q:** How do you check API server health endpoints?

**A:**
```bash
kubectl get --raw='/readyz?verbose'
kubectl get --raw='/livez?verbose'
curl -k https://localhost:6443/livez
```
`kubectl get componentstatuses` is deprecated and not reliable. Use these endpoints and the component Pods' status instead.

### TRB-018

**Objective:** Troubleshoot cluster components

**Type:** Command

**Q:** The API server works, but scheduling or controllers seem broken. How do you inspect the component Pods?

**A:**
```bash
kubectl get pods -n kube-system
kubectl describe pod kube-scheduler-cp-1 -n kube-system
kubectl logs kube-scheduler-cp-1 -n kube-system
kubectl logs kube-controller-manager-cp-1 -n kube-system
```
Look for crash loops, wrong kubeconfig paths (`/etc/kubernetes/scheduler.conf`, `controller-manager.conf`) or misspelled flags in the manifest.

### TRB-019

**Objective:** Troubleshoot cluster components

**Type:** Concept

**Q:** Why do `kubectl edit` and `kubectl delete` on a control plane Pod not fix anything?

**A:**
Control plane Pods are static Pods. What you see through the API is a read-only mirror Pod.
- Edits to the mirror Pod are not applied.
- Deleting the mirror Pod only makes the kubelet recreate it.

Change the manifest file in the static Pod directory instead. Also note: from v1.37, static Pods may not reference ConfigMaps or Secrets through the API.

### TRB-020

**Objective:** Troubleshoot cluster components

**Type:** Command

**Q:** How do you find the static Pod directory on a node, and what are static Pods on worker nodes?

**A:**
```bash
sudo grep staticPodPath /var/lib/kubelet/config.yaml
ls /etc/kubernetes/manifests/
```
Any node's kubelet can run static Pods from its own `staticPodPath`. Mirror Pods have the node name as a suffix (for example `web-node01`). To remove one, delete the file on that node.

### TRB-021

**Objective:** Troubleshoot cluster components

**Type:** Command

**Q:** How do you check etcd health and membership?

**A:**
```bash
sudo ETCDCTL_API=3 etcdctl \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/server.crt \
  --key=/etc/kubernetes/pki/etcd/server.key \
  endpoint health

# same flags, then:
#   member list -w table
#   endpoint status -w table
```
Common etcd problems: wrong certificate paths in the manifest, wrong data directory, disk full, or loss of quorum in multi-member clusters.

### TRB-022

**Objective:** Troubleshoot cluster components

**Type:** Concept

**Q:** How do you read a `FailedScheduling` event such as `0/3 nodes are available: 1 node(s) had untolerated taint {node-role.kubernetes.io/control-plane: }, 2 Insufficient cpu`?

**A:**
Each part explains why some nodes were rejected:
- 1 node rejected because of a taint the Pod does not tolerate (the control plane).
- 2 nodes rejected because the Pod's CPU request exceeds their unreserved allocatable CPU.

Fixes: lower the request, free or add capacity, or add a toleration. Other common reasons: `didn't match Pod's node affinity/selector`, `unbound immediate PersistentVolumeClaims`, `node(s) didn't match pod anti-affinity rules`.

### TRB-023

**Objective:** Troubleshoot cluster components

**Type:** Concept

**Q:** What breaks when kube-controller-manager is down?

**A:**
- Deployments, ReplicaSets, StatefulSets, Jobs and DaemonSets stop reconciling (no new Pods after changes or deletions).
- Nodes are not marked `NotReady`/`Unknown` and Pods on dead nodes are not evicted.
- EndpointSlices are not updated.
- CertificateSigningRequests are not signed (kube-controller-manager does CSR signing in kubeadm clusters).
- Garbage collection stops.

Existing running Pods keep running.

### TRB-024

**Objective:** Troubleshoot cluster components

**Type:** Command

**Q:** kubectl gives `x509: certificate signed by unknown authority` or talks to the wrong cluster. How do you inspect and fix the kubeconfig?

**A:**
```bash
kubectl config get-contexts
kubectl config current-context
kubectl config use-context <context>
kubectl config view --minify          # current context only
kubectl config view --raw --minify    # include certificate data
```
Check the `server:` address and port, the `certificate-authority-data`, and the user credentials. On a kubeadm control plane, `/etc/kubernetes/admin.conf` is the known-good reference.

### TRB-025

**Objective:** Troubleshoot cluster components

**Type:** Command

**Q:** How do you check that kube-proxy is working on the nodes?

**A:**
```bash
kubectl get ds kube-proxy -n kube-system
kubectl get pods -n kube-system -l k8s-app=kube-proxy -o wide
kubectl logs -n kube-system -l k8s-app=kube-proxy --tail=20
kubectl -n kube-system get cm kube-proxy -o yaml | grep -E 'mode|clusterCIDR'

# on a node, look for Service rules
sudo iptables-save | grep <service-name>
sudo nft list ruleset | grep <service-ip>      # nftables mode
```

### TRB-026

**Objective:** Monitor cluster and application resource usage

**Type:** Command

**Q:** Show current CPU and memory usage of nodes, of Pods sorted by CPU, and per container.

**A:**
```bash
kubectl top nodes
kubectl top pods -A --sort-by=cpu
kubectl top pods -n prod --sort-by=memory
kubectl top pod web -n prod --containers
kubectl top pods -l app=web
```
`kubectl top` needs metrics-server.

### TRB-027

**Objective:** Monitor cluster and application resource usage

**Type:** Concept

**Q:** How does the resource metrics pipeline work, and what are its limits?

**A:**
kubelet (container stats through its Summary API) → metrics-server (scrapes all kubelets) → Metrics API `metrics.k8s.io` (registered through the API aggregation layer) → used by `kubectl top`, HPA and VPA.

Limits: in-memory only, short time window, CPU and memory only. For history, alerting and custom metrics use a monitoring stack such as Prometheus.

### TRB-028

**Objective:** Monitor cluster and application resource usage

**Type:** Command

**Q:** `kubectl top` returns `error: Metrics API not available`. How do you troubleshoot it?

**A:**
```bash
kubectl get apiservices | grep metrics
kubectl get deploy metrics-server -n kube-system
kubectl logs -n kube-system deploy/metrics-server
```
- If the APIService is `False (MissingEndpoints)`, metrics-server Pods are not ready.
- If logs show `x509` errors scraping kubelets, lab clusters often need `--kubelet-insecure-tls` in the metrics-server args.
- If nothing exists, install metrics-server.

### TRB-029

**Objective:** Monitor cluster and application resource usage

**Type:** Command

**Q:** Write the name of the Pod using the most memory in namespace `prod` to `/opt/top-pod.txt`.

**A:**
```bash
kubectl top pods -n prod --sort-by=memory --no-headers | head -1 | awk '{print $1}' > /opt/top-pod.txt
cat /opt/top-pod.txt
```
For the node with the highest CPU: `kubectl top nodes --sort-by=cpu --no-headers | head -1 | awk '{print $1}'`.

### TRB-030

**Objective:** Monitor cluster and application resource usage

**Type:** Concept

**Q:** What is the difference between node Capacity and Allocatable?

**A:**
- Capacity: the node's total CPU, memory, ephemeral storage and Pod slots.
- Allocatable: Capacity minus `kube-reserved`, `system-reserved` and the hard eviction threshold. This is what the scheduler can give to Pods.

The scheduler compares the sum of Pod requests (not actual usage) to Allocatable.

### TRB-031

**Objective:** Monitor cluster and application resource usage

**Type:** Command

**Q:** How much CPU and memory is already requested on `node01`?

**A:**
```bash
kubectl describe node node01 | grep -A 10 "Allocated resources"
kubectl describe node node01 | grep -A 6 -E "^Capacity|^Allocatable"
```
"Allocated resources" shows the sum of requests and limits of Pods on the node, as a percentage of Allocatable.

### TRB-032

**Objective:** Monitor cluster and application resource usage

**Type:** Command

**Q:** List the CPU and memory requests and limits of every container in a namespace.

**A:**
```bash
kubectl get pods -n prod -o custom-columns=\
POD:.metadata.name,\
CPU_REQ:.spec.containers[*].resources.requests.cpu,\
MEM_REQ:.spec.containers[*].resources.requests.memory,\
CPU_LIM:.spec.containers[*].resources.limits.cpu,\
MEM_LIM:.spec.containers[*].resources.limits.memory
```

### TRB-033

**Objective:** Monitor cluster and application resource usage

**Type:** Command

**Q:** A Pod is rejected with `exceeded quota`. How do you see quota usage and limits in the namespace?

**A:**
```bash
kubectl describe resourcequota -n dev     # Used vs Hard for each resource
kubectl describe limitrange -n dev
kubectl get events -n dev --field-selector reason=FailedCreate
```
For Deployments, the rejection appears as a `FailedCreate` event on the ReplicaSet, not on a Pod.

### TRB-034

**Objective:** Manage and evaluate container output streams

**Type:** Concept

**Q:** Where do container logs come from, and where are they stored on the node?

**A:**
Containers write to stdout and stderr. The container runtime saves these streams to files, and the kubelet serves them to `kubectl logs`.
- `/var/log/pods/<namespace>_<pod>_<uid>/<container>/<restart-count>.log`
- `/var/log/containers/` holds symlinks to these files.

The kubelet rotates log files (defaults: `containerLogMaxSize: 10Mi`, `containerLogMaxFiles: 5`). Logs are removed when the Pod is deleted from the node.

### TRB-035

**Objective:** Manage and evaluate container output streams

**Type:** Command

**Q:** Show useful variants of `kubectl logs`.

**A:**
```bash
kubectl logs web                          # single-container Pod
kubectl logs web -c sidecar               # specific container
kubectl logs web --all-containers
kubectl logs -f web                       # follow
kubectl logs web --tail=50
kubectl logs web --since=1h
kubectl logs web --timestamps
kubectl logs -l app=web --prefix          # all Pods with the label
kubectl logs deploy/web                   # one Pod of the Deployment
kubectl logs job/batch
```

### TRB-036

**Objective:** Manage and evaluate container output streams

**Type:** Command

**Q:** A container keeps restarting and the current logs are empty. How do you see why the last run failed?

**A:**
```bash
kubectl logs web --previous          # or -p
kubectl logs web -c app --previous
kubectl describe pod web             # Last State: Terminated, Reason, Exit Code
```
`--previous` shows the logs of the previous instance of the container.

### TRB-037

**Objective:** Manage and evaluate container output streams

**Type:** Command

**Q:** How do you read container logs directly on a node without kubectl?

**A:**
```bash
sudo crictl ps -a --name web
sudo crictl logs <container-id>
sudo crictl logs --tail 20 <container-id>
sudo tail -f /var/log/pods/prod_web-*/web/0.log
```
Useful when the API server is down or you are debugging static Pods.

### TRB-038

**Objective:** Manage and evaluate container output streams

**Type:** YAML

**Q:** The app writes logs to `/var/log/app/app.log` instead of stdout, so `kubectl logs` is empty. How do you expose them?

**A:**
Add a sidecar that streams the file to its own stdout, sharing an `emptyDir`:
```yaml
spec:
  containers:
  - name: app
    image: myapp:1.0
    volumeMounts:
    - name: logs
      mountPath: /var/log/app
  - name: log-streamer
    image: busybox:1.36
    command: ["sh", "-c", "tail -n+1 -F /var/log/app/app.log"]
    volumeMounts:
    - name: logs
      mountPath: /var/log/app
  volumes:
  - name: logs
    emptyDir: {}
```
Then: `kubectl logs <pod> -c log-streamer`. It can also be a native sidecar (`initContainers` with `restartPolicy: Always`).

### TRB-039

**Objective:** Manage and evaluate container output streams

**Type:** Command

**Q:** Save only the error lines from Pod `web`'s logs to `/opt/web-errors.log`.

**A:**
```bash
kubectl logs web -n prod | grep -i error > /opt/web-errors.log
kubectl logs web -n prod > /opt/web-full.log 2>&1
```

### TRB-040

**Objective:** Manage and evaluate container output streams

**Type:** Command

**Q:** How do you run commands inside a running container to investigate?

**A:**
```bash
kubectl exec -it web -- sh
kubectl exec web -c app -- cat /etc/app/config.yaml
kubectl exec web -- env
kubectl exec web -- ls -l /data
```
If the image has no shell (distroless), use `kubectl debug` instead.

### TRB-041

**Objective:** Manage and evaluate container output streams

**Type:** Command

**Q:** Use `kubectl debug` for a container with no shell, for a crashing Pod, and for a node.

**A:**
```bash
# ephemeral debug container sharing the target container's process namespace
kubectl debug -it web --image=busybox:1.36 --target=app

# copy of the Pod with a shell instead of the crashing command
kubectl debug web -it --copy-to=web-debug --container=app -- sh

# shell on a node (host filesystem mounted at /host)
kubectl debug node/node01 -it --image=ubuntu
```

### TRB-042

**Objective:** Manage and evaluate container output streams

**Type:** Concept

**Q:** What do common container exit codes mean, and how do you read them?

**A:**
- 0: completed normally.
- 1: general application error.
- 126: command found but not executable.
- 127: command not found (wrong command or entrypoint).
- 137: killed with SIGKILL (128+9), often OOMKilled.
- 139: segmentation fault (128+11).
- 143: terminated with SIGTERM (128+15), normal graceful shutdown.

```bash
kubectl get pod web -o jsonpath='{.status.containerStatuses[0].lastState.terminated}'
```

### TRB-043

**Objective:** Manage and evaluate container output streams

**Type:** Concept

**Q:** A Pod is stuck in `Pending`. What are the usual causes?

**A:**
- Insufficient CPU or memory on all nodes for its requests.
- Taints without matching tolerations.
- nodeSelector, node affinity or anti-affinity that no node satisfies.
- An unbound PVC.
- The scheduler is not running (no events at all).

Run `kubectl describe pod <pod>` and read the Events.

### TRB-044

**Objective:** Manage and evaluate container output streams

**Type:** Concept

**Q:** What causes `ErrImagePull` / `ImagePullBackOff`, and how do you fix it?

**A:**
- Wrong image name or tag (typo, tag does not exist).
- Private registry without a valid `imagePullSecrets` entry.
- Node cannot reach the registry (DNS, proxy, firewall).
- Registry rate limiting.

`kubectl describe pod` shows the exact pull error. Fix the image with `kubectl set image` or by editing the controller, not the Pod.

### TRB-045

**Objective:** Manage and evaluate container output streams

**Type:** Concept

**Q:** A Pod is in `CrashLoopBackOff`. How do you investigate?

**A:**
The container starts, exits, and is restarted with growing back-off.
1. `kubectl logs <pod> --previous` to see why it exited.
2. `kubectl describe pod <pod>` for Last State, Exit Code and Events.
3. Check command and args, env vars, mounted config, and file permissions.
4. Check liveness probes that may be killing a healthy but slow app.
5. Check memory limits (exit code 137, reason OOMKilled).

### TRB-046

**Objective:** Manage and evaluate container output streams

**Type:** Concept

**Q:** A container shows `OOMKilled`. What does it mean and what can you do?

**A:**
The container used more memory than its memory limit, so the kernel killed it (exit code 137). Shown under `Last State: Terminated, Reason: OOMKilled` in `kubectl describe pod`.

Fixes: raise the memory limit, fix the memory leak, or tune the app's memory settings (for example the JVM heap). Check actual usage with `kubectl top pod --containers`.

### TRB-047

**Objective:** Manage and evaluate container output streams

**Type:** Concept

**Q:** What do `CreateContainerConfigError` and a Pod stuck in `ContainerCreating` usually mean?

**A:**
- `CreateContainerConfigError`: a referenced ConfigMap, Secret, or key inside one does not exist (env or envFrom).
- Stuck in `ContainerCreating`:
  - A volume cannot be attached or mounted (missing ConfigMap/Secret volume, PVC problems, CSI errors).
  - The CNI plugin fails to set up networking.
  - A very large image is still pulling.

`kubectl describe pod` Events name the exact missing object or mount error.

### TRB-048

**Objective:** Manage and evaluate container output streams

**Type:** Command

**Q:** How do you list events usefully: sorted, filtered to warnings, and for one object?

**A:**
```bash
kubectl get events -n prod --sort-by=.metadata.creationTimestamp
kubectl get events -A --field-selector type=Warning
kubectl events -n prod --for pod/web
kubectl events -n prod --types=Warning
kubectl get events -n prod -w
```
Events are kept for one hour by default. Check them early.

### TRB-049

**Objective:** Manage and evaluate container output streams

**Type:** Command

**Q:** A Pod is stuck in `Terminating`. What can cause it and how do you remove it?

**A:**
Causes: finalizers that are not being removed, the node is unreachable so the kubelet cannot confirm deletion, or the process ignores SIGTERM until the grace period ends.
```bash
kubectl get pod web -o jsonpath='{.metadata.finalizers}'
kubectl delete pod web --grace-period=0 --force
```
Force deletion only removes the API object. If the node is still alive, the container may keep running there briefly.

### TRB-050

**Objective:** Troubleshoot services and networking

**Type:** Concept

**Q:** A client cannot reach an app through its Service. What is a systematic checklist?

**A:**
1. Are the backend Pods `Running` and `Ready`?
2. Does the Service selector match the Pod labels?
3. Does the Service have endpoints?
4. Does `targetPort` match the port the container actually listens on?
5. Does the Service name resolve in DNS from the client Pod?
6. Is a NetworkPolicy blocking the traffic?
7. Is kube-proxy (or its CNI replacement) healthy?

### TRB-051

**Objective:** Troubleshoot services and networking

**Type:** Command

**Q:** Compare a Service's selector with Pod labels and check its endpoints.

**A:**
```bash
kubectl get svc web -n prod -o wide                  # SELECTOR column
kubectl get svc web -n prod -o jsonpath='{.spec.selector}'
kubectl get pods -n prod --show-labels
kubectl get pods -n prod -l app=web
kubectl get endpointslices -n prod -l kubernetes.io/service-name=web
```
If `kubectl get pods -l <selector>` returns nothing, the selector is wrong (or the labels are).

### TRB-052

**Objective:** Troubleshoot services and networking

**Type:** Concept

**Q:** A Service has no endpoints. What are the causes?

**A:**
- The selector does not match any Pod labels (typo, different key or value).
- Matching Pods exist but are not Ready (readiness probe failing). Not-ready Pods are excluded from serving endpoints.
- The Pods are in a different namespace than the Service.
- The Service has no selector, and nobody created an EndpointSlice manually.

### TRB-053

**Objective:** Troubleshoot services and networking

**Type:** Concept

**Q:** The Service has endpoints, but connections still fail. What should you check?

**A:**
- `targetPort` is wrong, or the app listens on a different port.
- The app listens on `127.0.0.1` instead of `0.0.0.0`, so it is unreachable from outside its Pod.
- A NetworkPolicy blocks ingress to the Pods or egress from the client.
- Protocol mismatch (TCP vs UDP).

Test the Pod IP directly to separate app problems from Service problems:
```bash
kubectl exec -it client -- wget -qO- -T 2 http://<pod-ip>:<container-port>
```

### TRB-054

**Objective:** Troubleshoot services and networking

**Type:** Command

**Q:** Test a Service from inside the cluster with curl.

**A:**
```bash
kubectl run curl --rm -it --image=curlimages/curl --restart=Never -- \
  curl -sS -m 3 http://web.prod.svc.cluster.local:80

kubectl run curl --rm -it -n prod --image=curlimages/curl --restart=Never -- \
  curl -sS -m 3 http://web
```

### TRB-055

**Objective:** Troubleshoot services and networking

**Type:** Command

**Q:** How do you test an app from your terminal without exposing it?

**A:**
```bash
kubectl port-forward svc/web 8080:80 -n prod
kubectl port-forward pod/web-abc123 8080:8080 -n prod
# in another terminal
curl http://localhost:8080
```
port-forward tunnels through the API server and kubelet to one Pod. If this works but the Service does not, the problem is in Service routing, DNS or NetworkPolicy, not the app.

### TRB-056

**Objective:** Troubleshoot services and networking

**Type:** Command

**Q:** DNS lookups fail inside Pods. How do you troubleshoot CoreDNS?

**A:**
```bash
kubectl get pods -n kube-system -l k8s-app=kube-dns
kubectl logs -n kube-system -l k8s-app=kube-dns
kubectl get svc kube-dns -n kube-system
kubectl get endpointslices -n kube-system -l kubernetes.io/service-name=kube-dns
kubectl -n kube-system get cm coredns -o yaml
kubectl exec -it <pod> -- cat /etc/resolv.conf
kubectl run t --rm -it --image=busybox:1.28 --restart=Never -- nslookup kubernetes.default
```
Check: CoreDNS Pods running and ready, kube-dns Service has endpoints, the Pod's nameserver equals the kube-dns ClusterIP, the Corefile has no syntax errors, and no NetworkPolicy blocks port 53.

### TRB-057

**Objective:** Troubleshoot services and networking

**Type:** Concept

**Q:** CoreDNS Pods are in CrashLoopBackOff with a log message about a detected loop. What is the cause?

**A:**
The `loop` plugin found that CoreDNS forwards queries to itself. Commonly, the node's `/etc/resolv.conf` points to a local stub resolver such as `127.0.0.53` (systemd-resolved), which CoreDNS inherits through `forward . /etc/resolv.conf`.

Fix: point the kubelet's `resolvConf` setting to the real upstream file (for example `/run/systemd/resolve/resolv.conf`), or set an explicit upstream in the `forward` line. Then restart CoreDNS.

### TRB-058

**Objective:** Troubleshoot services and networking

**Type:** Concept

**Q:** A NodePort Service works inside the cluster but not from outside. What do you check?

**A:**
- Firewall or cloud security group blocks the node port (30000-32767).
- The client uses the wrong node IP or the wrong nodePort (`kubectl get svc`).
- `externalTrafficPolicy: Local` and the node you hit has no backend Pod.
- kube-proxy is not running on that node.

### TRB-059

**Objective:** Troubleshoot services and networking

**Type:** Concept

**Q:** Pods on the same node can talk, but Pods on different nodes cannot. What are the likely causes?

**A:**
- CNI Pods (DaemonSet) are unhealthy on one or more nodes.
- The Pod CIDR configured in the CNI does not match `--pod-network-cidr`.
- A firewall blocks overlay or routing traffic between nodes (for example VXLAN UDP 4789 or 8472, or BGP TCP 179, depending on the CNI).
- IP forwarding is disabled on a node (`net.ipv4.ip_forward=0`).
- A NetworkPolicy blocks the traffic.

```bash
kubectl get pods -n kube-system -o wide | grep -E 'calico|cilium|flannel'
```

### TRB-060

**Objective:** Troubleshoot services and networking

**Type:** Concept

**Q:** An Ingress returns 404 or 503. What do you check?

**A:**
- An Ingress controller is installed and running.
- `ingressClassName` matches an existing IngressClass (or a default class exists).
- The request's Host header matches the rule `host`.
- Path and `pathType` match the request URL.
- The backend Service name and port exist in the same namespace and have endpoints (503 often means no endpoints).

```bash
kubectl describe ingress shop -n app
kubectl get ingressclass
kubectl logs -n <controller-namespace> deploy/<controller>
curl -H "Host: shop.example.com" http://<controller-ip>/
```

### TRB-061

**Objective:** Troubleshoot services and networking

**Type:** Concept

**Q:** An HTTPRoute is not routing traffic. Which status conditions tell you why?

**A:**
Gateway:
- `Accepted`: the controller accepted the Gateway config.
- `Programmed`: the data plane is configured and has an address.

HTTPRoute (per parent Gateway):
- `Accepted=False`: the Route cannot attach. Check `parentRefs` name, namespace and `sectionName`, the listener's `allowedRoutes`, and hostname overlap.
- `ResolvedRefs=False`: a backend is wrong. Check Service name and port, or a missing ReferenceGrant for cross-namespace backends.

```bash
kubectl describe httproute <name> -n <ns>
```

### TRB-062

**Objective:** Troubleshoot services and networking

**Type:** Command

**Q:** Show a custom table of Pod name, node, Pod IP and status.

**A:**
```bash
kubectl get pods -A -o custom-columns=\
NS:.metadata.namespace,\
NAME:.metadata.name,\
NODE:.spec.nodeName,\
IP:.status.podIP,\
STATUS:.status.phase
```

### TRB-063

**Objective:** Troubleshoot services and networking

**Type:** Command

**Q:** Use jsonpath to list node InternalIPs and to list all Service ClusterIPs with names.

**A:**
```bash
kubectl get nodes -o jsonpath='{.items[*].status.addresses[?(@.type=="InternalIP")].address}'

kubectl get svc -A -o jsonpath='{range .items[*]}{.metadata.namespace}{"\t"}{.metadata.name}{"\t"}{.spec.clusterIP}{"\n"}{end}'
```
`range ... end` prints one line per item. `?(@.field=="value")` filters a list.

### TRB-064

**Objective:** Troubleshoot services and networking

**Type:** Command

**Q:** List every Pod in the cluster that is not Running, sorted by restart count.

**A:**
```bash
kubectl get pods -A --field-selector=status.phase!=Running
kubectl get pods -A --sort-by='.status.containerStatuses[0].restartCount'
```
Note: CrashLoopBackOff Pods have phase `Running`, so also check the STATUS and RESTARTS columns.
