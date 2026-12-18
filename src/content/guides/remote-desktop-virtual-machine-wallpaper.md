---
title: "Fix Missing Wallpaper in Remote Desktop & VMs (RDP)"
description: "Restore a black or missing desktop wallpaper in Windows Remote Desktop (RDP), Hyper-V, VirtualBox, and VMware with exact Experience and policy settings."
h1: "Wallpaper missing in Remote Desktop or a virtual machine"
lead: "You connect to another PC and the desktop is a flat colour, or you open a virtual machine and the picture looks stretched and soft. Neither is a fault in the image. A remote session and a virtual machine are separate screens with their own settings, and both have good reasons to drop or resize the background. Here is what causes it and what to change."
breadcrumb: "Remote Desktop and virtual machines"
group: "Desktop"
badge: "Windows"
indexTitle: "Remote Desktop and VM Wallpaper: Fix Black or Stretched Backgrounds"
summary: "Why a remote session shows a plain background, how Hyper-V, VirtualBox and VMware resize the picture, and which wallpapers stay clean."
order: 75
articleClass: "prose"
llmsTitle: "Remote Desktop and VM Wallpaper"
llmsSummary: "Fix a black or plain background over Remote Desktop and a stretched picture in Hyper-V, VirtualBox or VMware"
llmsOrder: 30
quickAnswer: "Remote Desktop hides your wallpaper to save bandwidth unless you open Remote Desktop Connection -> Show Options -> Experience and check Desktop background (or switch speed to LAN 10 Mbps+). In VirtualBox, VMware, or Hyper-V, install Guest Additions / VMware Tools / Enhanced Session Mode so the VM matches your host's native 4K or QHD resolution."
faqs:
  - q: "Why does my Remote Desktop wallpaper stay black even after checking 'Desktop background' in Experience?"
    a: "The remote Windows host may enforce a Group Policy blocking backgrounds over RDP. On the host PC, check `gpedit.msc` under Computer Configuration -> Administrative Templates -> Windows Components -> Remote Desktop Services -> Remote Desktop Session Host -> Remote Session Environment and ensure 'Enforce Removal of Remote Desktop Wallpaper' is Disabled or Not Configured."
  - q: "How do I fix a stretched or low-resolution wallpaper inside VirtualBox or VMware?"
    a: "Install VirtualBox Guest Additions (`Devices -> Insert Guest Additions CD image`) or VMware Tools, enable Auto-resize Guest Display, and then download a wallpaper matching the full-screen guest resolution."
  - q: "Which wallpaper style uses the least bandwidth and causes zero lag over Remote Desktop?"
    a: "Calm minimalist scenes, smooth architectural plaster, and dark AMOLED wallpapers with large uniform shadow zones compress far more efficiently over RDP than noisy high-frequency forest foliage."
faqId: "rdp-vm-wallpaper-faq-heading"
---

## Remote Desktop shows a plain or black background

Remote Desktop sends the screen over the network, and a full-screen photo is one of the most expensive things to send. So the connection often leaves it out on purpose.

- **The client turned it off.** In the Remote Desktop Connection app, click **Show Options → Experience** and tick **Desktop background**. The slower connection profiles clear this box automatically; choosing **LAN (10 Mbps or higher)** or **Detect connection quality automatically** usually brings it back.
- **The server removes it.** A server or shared PC can enforce a plain background for every remote user. The policy is called **Enforce Removal of Remote Desktop Wallpaper**, under **Remote Desktop Session Host → Remote Session Environment**. If it is enabled, only the administrator can change it.
- **Your company sets the wallpaper.** On a work or school PC, a policy can force one picture or a solid colour for everyone. Your own choice is ignored; ask the administrator, or see [why a wallpaper will not change](/guides/wallpaper-wont-change/).
- **The remote PC has its own wallpaper.** Over Remote Desktop you see the remote machine's background, not the one on the PC in front of you. Set the picture on the remote machine, while connected, in **Settings → Personalisation → Background**.

The remote session also uses its own resolution. If you connect full screen, it normally matches your monitor, so a wallpaper that suits your real screen size works there too; see the [screen resolution guide](/guides/screen-resolutions/) for the right size.

## The picture looks stretched or soft in a virtual machine

A virtual machine draws into a window. If the guest system thinks its screen is, say, 1024×768 while the window is far larger, everything including the wallpaper is scaled up and loses sharpness.

- **Install the guest tools.** VirtualBox Guest Additions, VMware Tools or the Hyper-V integration services let the guest follow the window size. Without them the resolution stays fixed at a small default.
- **Use a resizable display mode.** In Hyper-V, **Enhanced Session** gives a proper full-screen resolution. In VirtualBox and VMware, turn on automatic guest resizing in the View menu.
- **Pick the fit that suits the shape.** If the window is not 16:9, choose **Fill** and accept a small crop, or use a wallpaper made for that shape. [Why a wallpaper looks zoomed or cropped](/guides/wallpaper-zoomed-or-cropped/) explains the options.
- **High-density host screens.** On a 4K or Retina host, a VM at 100% scaling looks tiny, and at fractional scaling it can look blurry. See the [display scaling guide](/guides/display-scaling/) and set the guest to a matching scale.

## Which wallpaper works best on a remote screen

- **Calm, low-contrast pictures.** Smooth gradients and soft scenes compress well, so they stay clean even when the connection is limited. Busy detail is where compression artefacts appear first.
- **A dark, quiet picture for a work VM.** It keeps windows and icons easy to read, and a different look from your own desktop makes it obvious which machine you are typing into. See [wallpapers that keep icon labels readable](/guides/wallpaper-for-desktop-icons/).
- **A different background per machine.** A colour or scene for each server or VM prevents mistakes such as running a command on the wrong one.

## Quick checklist

1. Is "Desktop background" ticked in the Experience tab of the Remote Desktop client?
2. Does the server or a company policy remove or force the wallpaper?
3. Are the guest tools installed and automatic resizing switched on in the VM?
4. Is the guest resolution close to the window size, and is the picture file at least that large?

<p class="muted">For the normal steps on the machine itself, see the <a href="/guides/windows-11/">Windows 11 guide</a> or the <a href="/guides/windows-10/">Windows 10 guide</a>.</p>

<div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:1.25rem;">
<a href="/new/" class="btn">See the newest wallpapers</a>
<a href="/guides/" class="btn secondary">All guides</a>
</div>
